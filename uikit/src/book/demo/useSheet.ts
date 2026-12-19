import { useEffect, useMemo, useRef, useState } from "react"
import { BACKGROUNDS, type SheetChip, type SheetFlash, type SheetTab } from "../LayoutsSheet/sheet"
import { contactSheet, gridOf, LAYOUTS, type Layout, layoutsFor, TEMPLATES } from "./layouts"
import { PAGE_TEMPLATES, pageContactSheet, pageLayouts, type PageSide } from "./pageLayouts"
import { onPage, onSpread } from "./singleBook"
import {
  deletedWords,
  duplicateTemplate,
  alreadyWords,
  nextTemplateName,
  removeTemplate,
  renameTemplate,
  restoreTemplate,
  sameTemplate,
} from "./templates"

/* The Layouts sheet's state (hand-off 4.6, Designer spec rd-book 3 `LayoutsSheet`, 4.6; rd-book B11): open or
   closed, the tab, the chip, the layout kept and the one under the pointer, `Contact sheet` with its columns and
   rows, Spacing and Background. A tile under the pointer shows on the spread at once and goes when the pointer
   leaves; a click keeps it. `Contact sheet` lays the spread out as a grid inside the Spacing margins; then no tile
   is pressed and the steppers and sliders change the grid as they move.
   On a single page (rd-prod-w2-2 §4, KS6) the sheet holds the page's ten layouts, its templates and its contact
   sheet, all in fractions of the page as its tiles draw them; what it lays on the table is that page's half of the
   spread. */

export {
  BACKGROUNDS,
  CHIPS,
  GAP_MAX,
  GRID_MAX,
  GRID_MIN,
  MARGIN_MAX,
  type Sheet,
  type SheetChip,
  type SheetTab,
} from "../LayoutsSheet/sheet"

/** The book's templates of each shape: a pair's (two pages) and a single page's. */
export interface SheetLists {
  pair: readonly Layout[]
  page: readonly Layout[]
}

/** Where a scenario opens the sheet. `contact`: `Contact sheet` applied with these columns × rows. `templates`: the
 *  book's templates of the shape on the table (the Studio's two when not given: a pair's or a page's); `menu`: the
 *  template whose menu is open; `naming`: the template whose name is open for typing (rd-book B12). `lists`,
 *  `margin`, `gap`: what the pager's turn carries to the next cell (rd-prod-w2-2 §5). */
export interface SheetStart {
  open?: boolean
  tab?: SheetTab
  chip?: SheetChip
  contact?: { cols: number; rows: number }
  templates?: readonly Layout[]
  lists?: SheetLists
  margin?: number
  gap?: number
  menu?: string
  naming?: string
  /** The spread's own arrangement (rd-book-1 2.5, `Layouts sheet, custom`): no tile pressed, the line of
   *  `Save as template` starts with it. BookDemo's own sheet holds it (`SheetHeld`, `BookStart.sheet`) as it holds a drawn spread's: a
   *  layout taken says it is gone, with Undo. */
  custom?: Layout
}

/** A toast the sheet asks for: its words and, for `Delete`, what `Undo` does. */
export interface SheetToast {
  text: string
  undo?: () => void
}

/** The layout the spread has, held outside the sheet (Arrange's, with Undo), and how the sheet keeps another. */
export interface SheetHeld {
  layout: Layout
  keep: (layout: Layout) => void
  /** The spread's own arrangement while nothing took its place and it is no template yet (rd-book-1 2.5). */
  custom?: Layout | null
  /** The template that arrangement was saved as: pressed on My templates while the spread has it. */
  tied?: string | null
  /** `Save as template` on that arrangement: the spread has the new template now. */
  own?: (template: Layout) => void
  /** The spread's ground, held outside: `Background` shows it (none: White) and a swatch sets it, so a spread with
   *  its own ground (White, Black) takes the swatch too (demo-book-clean). */
  ground?: { value: string | undefined; set: (colour: string) => void }
  /** The book's templates held above the spread's frame (BookDemo's `SheetBook`): the pager's turn mounts a fresh
   *  frame, and a template saved, deleted or restored (a Delete toast's Undo after the turn) is the book's. */
  book?: SheetBook
}

/** The book's two lists of templates and the count of templates made, kept across the pager's turns: none yet
 *  while the sheet holds the lists it opened with; each new template's id is one no template had (M356). */
export interface SheetBook {
  lists: SheetLists | null
  setLists: (next: (now: SheetLists | null) => SheetLists) => void
  made: { current: number }
}

/** A template id no template of either list has: `template-new-N`, N counted on from `made`. */
export function freshId(lists: SheetLists, made: { current: number }): string {
  const taken = new Set([...lists.pair, ...lists.page].map((l) => l.id))
  for (;;) {
    made.current += 1
    const id = `template-new-${String(made.current)}`
    if (!taken.has(id)) return id
  }
}

/** The frames `Save as template` keeps: the spread's own arrangement (its real boxes) when it has one, else what
 *  the spread shows. */
export function savedFrames(custom: Layout | null, shown: Layout): Layout["frames"] {
  return custom ? custom.frames : shown.frames
}

const photosOf = (chip: SheetChip) => (chip === "any" ? null : chip === "4+" ? 4 : Number(chip))

/** The two lists as a sheet opens: `start.templates` is the list of the shape on the table. */
function listsOf(start: SheetStart, side: PageSide | undefined): SheetLists {
  if (start.lists) return start.lists
  return side
    ? { pair: TEMPLATES, page: start.templates ?? PAGE_TEMPLATES }
    : { pair: start.templates ?? TEMPLATES, page: PAGE_TEMPLATES }
}

/** The sheet's two lists: the book's when held above the frame (`book`), else the sheet's own; and a new id. */
function useLists(start: SheetStart, side: PageSide | undefined, held: SheetHeld | undefined) {
  const book = held?.book
  const [ownLists, setOwnLists] = useState<SheetLists>(() => listsOf(start, side))
  const ownMade = useRef(0)
  const lists = book?.lists ?? ownLists
  const setLists = (next: (now: SheetLists) => SheetLists) => {
    if (book) book.setLists((now) => next(now ?? ownLists))
    else setOwnLists(next)
  }
  return { lists, setLists, newId: () => freshId(lists, book?.made ?? ownMade) }
}

/** A layout of the sheet as the table lays it: on a single page, that page's half of the spread. */
const onTable = (l: Layout, side: PageSide | undefined): Layout =>
  side ? { ...l, frames: l.frames.map((f) => onSpread(f, side)) } : l

/** A layout of the table as the sheet draws it: on a single page, in fractions of the page. */
const onSheet = (l: Layout, side: PageSide | undefined): Layout =>
  side ? { ...l, frames: l.frames.map((f) => onPage(f, side)) } : l

/** `Contact sheet` as the table lays it: across the spread, or across a single page (`pageContactSheet`). */
const contactLaid = (side: PageSide | undefined, cols: number, rows: number, margin: number, gap: number): Layout =>
  side ? onTable(pageContactSheet(side, cols, rows, margin, gap), side) : contactSheet(cols, rows, margin, gap)

/** `own`: the layout the spread has. `notify`: shows a toast (the demo's region). `held`: the layout kept is held
 *  outside (a tile or `Apply` goes to `held.keep`); without it the sheet keeps its own. `side`: the table holds a
 *  single page on this side (rd-prod-w2-2 §4): the page's layouts and templates, `page` on; none for a pair. */
export function useSheet(
  own: Layout,
  start: SheetStart,
  notify: (toast: SheetToast) => void = () => undefined,
  held?: SheetHeld,
  side?: PageSide,
) {
  const [open, setOpen] = useState(start.open ?? true)
  const [tab, setTab] = useState<SheetTab>(start.tab ?? "all")
  const [chip, setChip] = useState<SheetChip>(start.chip ?? "any")
  const { lists, setLists, newId } = useLists(start, side, held)
  const shape = side ? "page" : "pair"
  const templates = lists[shape]
  const setTemplates = (next: (now: readonly Layout[]) => readonly Layout[]) =>
    setLists((l) => ({ ...l, [shape]: next(l[shape]) }))
  const layouts = useMemo(() => (side ? pageLayouts(side) : LAYOUTS), [side])
  const [naming, setNaming] = useState<string | null>(start.naming ?? null)
  const [menuAt, setMenuAt] = useState<string | null>(start.menu ?? null)
  const [ownKept, setKept] = useState(own.id)
  const [hovered, setHovered] = useState<string | null>(null)
  const [ownContact, setContactOn] = useState(start.contact !== undefined)
  const [ownCols, setOwnCols] = useState(start.contact?.cols ?? 3)
  const [ownRows, setOwnRows] = useState(start.contact?.rows ?? 2)
  const [margin, setMargin] = useState(start.margin ?? 18)
  const [gap, setGap] = useState(start.gap ?? 5)
  const [background, setBackground] = useState<string>(BACKGROUNDS[0])
  // a second `Save as template` of the same arrangement: the tile that flashes (`n`: each save flashes anew) and
  // the status line it leaves
  const [flash, setFlash] = useState<SheetFlash | null>(null)
  const [said, setSaid] = useState<{ text: string; id: number } | null>(null)

  const photos = photosOf(chip)
  // held: `Contact sheet` kept stays on, its grid the one kept (Undo brings the steppers back with it)
  const heldGrid = held ? gridOf(held.layout.id) : null
  const cols = heldGrid?.cols ?? ownCols
  const rows = heldGrid?.rows ?? ownRows
  // one layout a grid: a new one each render would lay the spread out again each render (React #185)
  const contact = useMemo(() => contactLaid(side, cols, rows, margin, gap), [side, cols, rows, margin, gap])
  // every layout of the sheet as the table lays it, one object each while the lists stand (the spread's paper
  // follows `shown` by identity)
  const all = useMemo(() => [...layouts, ...templates].map((l) => onTable(l, side)), [layouts, templates, side])
  const kept = held ? held.layout.id : ownKept
  const contactOn = held ? heldGrid !== null : ownContact
  /** A stepper moved: held, the grid on the spread is kept anew (one step of Undo); the steppers keep it too. */
  const setGrid = (c: number, r: number) => {
    setOwnCols(c)
    setOwnRows(r)
    if (held && heldGrid && (c !== cols || r !== rows)) held.keep(contactLaid(side, c, r, margin, gap))
  }
  /** A layout by its id as the table lays it. */
  const byId = (id: string) => all.find((l) => l.id === id) ?? (held && id === kept ? held.layout : own)
  const keptLayout = byId(kept)
  const shown = hovered !== null ? byId(hovered) : contactOn ? contact : keptLayout
  // the spread's own arrangement and its template are held outside (BookDemo's Arrange, SheetDemo's `custom`); the
  // sheet draws a page's in fractions of the page
  const heldCustom = held?.custom ?? null
  const custom = useMemo(() => (heldCustom ? onSheet(heldCustom, side) : null), [heldCustom, side])
  const tiedId = held?.tied ?? null
  // the spread's tie lives as long as its template does
  const tied = tiedId === null ? null : (templates.find((l) => l.id === tiedId) ?? null)
  // the scenario's `Contact sheet` on a held layout: kept once as the sheet opens (rd-prod-w2-2 §6, 16)
  const opening = useRef(held && start.contact ? { keep: held.keep, grid: contact } : null)
  useEffect(() => {
    const o = opening.current
    opening.current = null
    o?.keep(o.grid)
  }, [])

  const remove = (id: string) => {
    const { list, removed } = removeTemplate(templates, id)
    if (!removed) return
    setTemplates(() => list)
    setHovered((h) => (h === id ? null : h))
    notify({
      text: deletedWords(removed.template.name),
      undo: () => setTemplates((now) => restoreTemplate(now, removed.template, removed.at)),
    })
  }
  /** `Save as template`: what the spread shows (its own arrangement's real boxes when it has one), as
   *  `Template N` on My templates, its name open for typing. Its own arrangement: the spread has the template now,
   *  pressed, and nothing on the paper moves (rd-book-1 2.5). An arrangement My templates already has adds
   *  nothing: that tile flashes and the status line says `Already in My templates as “<name>”` (rd-prod-w2 P16b). */
  const save = () => {
    const frames = savedFrames(custom, onSheet(shown, side))
    // the same arrangement saved before (rd-prod-w2 P16b): nothing added, My templates shows that tile, which
    // flashes, and the status line names it; the spread's own arrangement is tied to it
    const same = sameTemplate(templates, frames)
    const t: Layout = same ?? { id: newId(), name: nextTemplateName(templates), frames }
    setTab("mine")
    if (layoutsFor(photos, [t]).length === 0) setChip("any")
    if (same) {
      setFlash((f) => ({ id: same.id, n: (f?.n ?? 0) + 1 }))
      setSaid((s) => ({ text: alreadyWords(same.name), id: (s?.id ?? 0) + 1 }))
    } else {
      setTemplates((now) => [...now, t])
      setNaming(t.id)
      setSaid(null)
    }
    if (custom) held?.own?.(t)
  }

  return {
    open,
    // a tile under the pointer as the sheet closes is not shown any more
    toggle: () => {
      setOpen((o) => !o)
      setHovered(null)
      setSaid(null)
    },
    close: () => {
      setOpen(false)
      setHovered(null)
      setSaid(null)
    },
    tab,
    setTab,
    chip,
    setChip,
    /** The tiles of the tab, narrowed by the chip; the tabs' counts do not narrow. */
    tiles: layoutsFor(photos, tab === "all" ? layouts : templates),
    counts: { all: layouts.length, mine: templates.length },
    /** A single page on the table: its tiles three a row and its words (rd-prod-w2-2 §3.3). */
    page: side !== undefined,
    /** Nothing to keep: the layout kept has no photo frame (page 1; a pair with none too, §5). */
    saveOff: custom === null && !contactOn && keptLayout.frames.length === 0,
    /** What the pager's turn carries to the next cell (rd-prod-w2-2 §5): open, tab, chip, both shapes' templates
     *  and the Spacing; the layout shown under the pointer, a menu and the list's scroll stay behind. */
    carry: (): SheetStart => ({ open, tab, chip, lists, margin, gap }),
    photos,
    /** The book has no templates at all (not only none for the chip). */
    noTemplates: templates.length === 0,
    /** The template whose menu a scenario opens with, until that menu closes. */
    menuAt,
    menuDone: () => setMenuAt(null),
    /** The template whose name is open for typing. */
    naming,
    startNaming: setNaming,
    /** The name typed: kept (an empty one keeps the old), and the field goes. */
    rename: (id: string, name: string | null) => {
      if (name !== null) setTemplates((now) => renameTemplate(now, id, name))
      setNaming(null)
    },
    duplicate: (id: string) => setTemplates((now) => duplicateTemplate(now, id, newId())),
    remove,
    save,
    /** The template a second save of its arrangement flashes, or none yet. */
    flash,
    /** The status line a second save leaves (`Already in My templates as “…”`) until the sheet closes. */
    said,
    /** The pressed tile: none while `Contact sheet` lays the spread out or the spread has its own arrangement;
     *  the template that arrangement was saved as while the spread has it. */
    pressed: custom || contactOn ? null : (tied?.id ?? kept),
    /** The spread's own arrangement (the line of `Save as template` starts with it), or null. */
    custom,
    /** The template the spread's own arrangement was saved as, while the spread has it. */
    tied,
    /** The book's templates (My templates, not narrowed by the chip). */
    templates,
    keep: (id: string) => {
      if (held) {
        held.keep(byId(id))
        return
      }
      setKept(id)
      setContactOn(false)
    },
    hover: (id: string, on: boolean) => setHovered((h) => (on ? id : h === id ? null : h)),
    applyContact: () => (held ? held.keep(contact) : setContactOn(true)),
    cols,
    rows,
    setCols: (c: number) => setGrid(c, rows),
    setRows: (r: number) => setGrid(cols, r),
    margin,
    gap,
    setMargin,
    setGap,
    background: held?.ground ? (held.ground.value ?? BACKGROUNDS[0]) : background,
    setBackground: held?.ground ? held.ground.set : setBackground,
    /** What the spread shows: the tile under the pointer, else the contact sheet, else the layout kept. */
    shown,
  }
}
