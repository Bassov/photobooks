import { useState } from "react"
import { contactSheet, LAYOUTS, type Layout, layoutsFor, TEMPLATES } from "./layouts"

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

/** Where a scenario opens the sheet. `contact`: `Contact sheet` applied with these columns × rows. */
export interface SheetStart {
  open?: boolean
  tab?: SheetTab
  chip?: SheetChip
  contact?: { cols: number; rows: number }
}

const photosOf = (chip: SheetChip) => (chip === "any" ? null : chip === "4+" ? 4 : Number(chip))

/** `own`: the layout the spread has. */
export function useSheet(own: Layout, start: SheetStart) {
  const [open, setOpen] = useState(start.open ?? true)
  const [tab, setTab] = useState<SheetTab>(start.tab ?? "all")
  const [chip, setChip] = useState<SheetChip>(start.chip ?? "any")
  const [kept, setKept] = useState(own.id)
  const [hovered, setHovered] = useState<string | null>(null)
  const [contactOn, setContactOn] = useState(start.contact !== undefined)
  const [cols, setCols] = useState(start.contact?.cols ?? 3)
  const [rows, setRows] = useState(start.contact?.rows ?? 2)
  const [margin, setMargin] = useState(18)
  const [gap, setGap] = useState(5)
  const [background, setBackground] = useState<string>(BACKGROUNDS[0])

  const all = [...LAYOUTS, ...TEMPLATES]
  const byId = (id: string) => all.find((l) => l.id === id) ?? own
  const photos = photosOf(chip)
  const contact = contactSheet(cols, rows, margin, gap)
  const shown = hovered !== null ? byId(hovered) : contactOn ? contact : byId(kept)

  return {
    open,
    toggle: () => setOpen((o) => !o),
    close: () => setOpen(false),
    tab,
    setTab,
    chip,
    setChip,
    /** The tiles of the tab, narrowed by the chip; the tabs' counts do not narrow. */
    tiles: layoutsFor(photos, tab === "all" ? LAYOUTS : TEMPLATES),
    counts: { all: LAYOUTS.length, mine: TEMPLATES.length },
    photos,
    /** The pressed tile: none while `Contact sheet` lays the spread out. */
    pressed: contactOn ? null : kept,
    keep: (id: string) => {
      setKept(id)
      setContactOn(false)
    },
    hover: (id: string, on: boolean) => setHovered((h) => (on ? id : h === id ? null : h)),
    applyContact: () => setContactOn(true),
    cols,
    rows,
    setCols,
    setRows,
    margin,
    gap,
    setMargin,
    setGap,
    background,
    setBackground,
    /** What the spread shows: the tile under the pointer, else the contact sheet, else the layout kept. */
    shown,
  }
}

export type Sheet = ReturnType<typeof useSheet>
