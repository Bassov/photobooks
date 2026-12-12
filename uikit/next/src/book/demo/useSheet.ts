import { useMemo, useRef, useState } from "react"
import { contactSheet, gridOf, LAYOUTS, type Layout, layoutsFor, TEMPLATES } from "./layouts"
import {
  deletedWords,
  duplicateTemplate,
  nextTemplateName,
  removeTemplate,
  renameTemplate,
  restoreTemplate,
} from "./templates"

/* The Layouts sheet's state (hand-off 4.6, Designer spec rd-book 3 `LayoutsSheet`, 4.6; rd-book B11): open or
   closed, the tab, the chip, the layout kept and the one under the pointer, `Contact sheet` with its columns and
   rows, Spacing and Background. A tile under the pointer shows on the spread at once and goes when the pointer
   leaves; a click keeps it. `Contact sheet` lays the spread out as a grid inside the Spacing margins; then no tile
   is pressed and the steppers and sliders change the grid as they move. */

export type SheetTab = "all" | "mine"
export type SheetChip = "any" | "1" | "2" | "3" | "4+"

export const CHIPS: readonly SheetChip[] = ["any", "1", "2", "3", "4+"]
/** The six grounds of `Background` (Studio kit.js `swatches`), white first. */
export const BACKGROUNDS = ["#ffffff", "#f2ecdf", "#d9d9d5", "#8e908b", "#3a3a38", "#111111"] as const
/** Steppers of `Contact sheet`: 1 to 6 (Designer spec rd-book 4.6). */
export const GRID_MIN = 1
export const GRID_MAX = 6
/** Spacing in mm: the Studio's sliders stand at 60 % (18 mm) and 25 % (5 mm). */
export const MARGIN_MAX = 30
export const GAP_MAX = 20

/** Where a scenario opens the sheet. `contact`: `Contact sheet` applied with these columns × rows. `templates`: the
 *  book's templates (the Studio's two when not given); `menu`: the template whose menu is open; `naming`: the
 *  template whose name is open for typing (rd-book B12). */
export interface SheetStart {
  open?: boolean
  tab?: SheetTab
  chip?: SheetChip
  contact?: { cols: number; rows: number }
  templates?: readonly Layout[]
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
}

/** The frames `Save as template` keeps: the spread's own arrangement (its real boxes) when it has one, else what
 *  the spread shows. */
export function savedFrames(custom: Layout | null, shown: Layout): Layout["frames"] {
  return custom ? custom.frames : shown.frames
}

const photosOf = (chip: SheetChip) => (chip === "any" ? null : chip === "4+" ? 4 : Number(chip))

/** `own`: the layout the spread has. `notify`: shows a toast (the demo's region). `held`: the layout kept is held
 *  outside (a tile or `Apply` goes to `held.keep`); without it the sheet keeps its own. */
export function useSheet(
  own: Layout,
  start: SheetStart,
  notify: (toast: SheetToast) => void = () => undefined,
  held?: SheetHeld,
) {
  const [open, setOpen] = useState(start.open ?? true)
  const [tab, setTab] = useState<SheetTab>(start.tab ?? "all")
  const [chip, setChip] = useState<SheetChip>(start.chip ?? "any")
  const [templates, setTemplates] = useState<readonly Layout[]>(start.templates ?? TEMPLATES)
  const [naming, setNaming] = useState<string | null>(start.naming ?? null)
  const [menuAt, setMenuAt] = useState<string | null>(start.menu ?? null)
  const made = useRef(0)
  const newId = () => {
    made.current += 1
    return `template-new-${String(made.current)}`
  }
  const [ownKept, setKept] = useState(own.id)
  const [hovered, setHovered] = useState<string | null>(null)
  const [ownContact, setContactOn] = useState(start.contact !== undefined)
  const [ownCols, setOwnCols] = useState(start.contact?.cols ?? 3)
  const [ownRows, setOwnRows] = useState(start.contact?.rows ?? 2)
  const [margin, setMargin] = useState(18)
  const [gap, setGap] = useState(5)
  const [background, setBackground] = useState<string>(BACKGROUNDS[0])

  const photos = photosOf(chip)
  // held: `Contact sheet` kept stays on, its grid the one kept (Undo brings the steppers back with it)
  const heldGrid = held ? gridOf(held.layout.id) : null
  const cols = heldGrid?.cols ?? ownCols
  const rows = heldGrid?.rows ?? ownRows
  // one layout a grid: a new one each render would lay the spread out again each render (React #185)
  const contact = useMemo(() => contactSheet(cols, rows, margin, gap), [cols, rows, margin, gap])
  const all = [...LAYOUTS, ...templates]
  const kept = held ? held.layout.id : ownKept
  const contactOn = held ? heldGrid !== null : ownContact
  /** A stepper moved: held, the grid on the spread is kept anew (one step of Undo); the steppers keep it too. */
  const setGrid = (c: number, r: number) => {
    setOwnCols(c)
    setOwnRows(r)
    if (held && heldGrid && (c !== cols || r !== rows)) held.keep(contactSheet(c, r, margin, gap))
  }
  const byId = (id: string) => all.find((l) => l.id === id) ?? (held && id === kept ? held.layout : own)
  const shown = hovered !== null ? byId(hovered) : contactOn ? contact : byId(kept)
  // the spread's own arrangement and its template are held outside (BookDemo's Arrange, SheetDemo's `custom`)
  const custom = held?.custom ?? null
  const tiedId = held?.tied ?? null
  // the spread's tie lives as long as its template does
  const tied = tiedId === null ? null : (templates.find((l) => l.id === tiedId) ?? null)

  const remove = (id: string) => {
    const { list, removed } = removeTemplate(templates, id)
    if (!removed) return
    setTemplates(list)
    setHovered((h) => (h === id ? null : h))
    notify({
      text: deletedWords(removed.template.name),
      undo: () => setTemplates((now) => restoreTemplate(now, removed.template, removed.at)),
    })
  }
  /** `Save as template`: what the spread shows (its own arrangement's real boxes when it has one), as
   *  `Template N` on My templates, its name open for typing. Its own arrangement: the spread has the template now,
   *  pressed, and nothing on the paper moves (rd-book-1 2.5). */
  const save = () => {
    const t: Layout = { id: newId(), name: nextTemplateName(templates), frames: savedFrames(custom, shown) }
    setTemplates((now) => [...now, t])
    setTab("mine")
    if (layoutsFor(photos, [t]).length === 0) setChip("any")
    setNaming(t.id)
    if (custom) held?.own?.(t)
  }

  return {
    open,
    // a tile under the pointer as the sheet closes is not shown any more
    toggle: () => {
      setOpen((o) => !o)
      setHovered(null)
    },
    close: () => {
      setOpen(false)
      setHovered(null)
    },
    tab,
    setTab,
    chip,
    setChip,
    /** The tiles of the tab, narrowed by the chip; the tabs' counts do not narrow. */
    tiles: layoutsFor(photos, tab === "all" ? LAYOUTS : templates),
    counts: { all: LAYOUTS.length, mine: templates.length },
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

export type Sheet = ReturnType<typeof useSheet>
