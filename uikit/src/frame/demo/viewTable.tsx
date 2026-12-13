/* What the frame's table shows in the kit's demos (hand-off switch-accept C3): the real thing the view names, drawn
   by the stages that own it, as mock-ups `02b`–`02d`, `03b`, `05b`, `06b`, `13`–`13g`, `30`, `31` draw it. The
   whole book is `spread-list-panel` / `Book`, a spread `pasteboard-workspace` / `Spread`, Design the Design place at
   rest, the cover `cover-editor` / `Cover`. Kit only: the components are imported, never copied. */

import type { ReactNode } from "react"
import type { Key } from "react-aria-components"
import { BOOK, FOCUS, type SampleBook } from "../../book/demo/book"
import { Flatplan } from "../../book/Flatplan/Flatplan"
import { SpreadOnTable } from "../../book/SpreadOnTable/SpreadOnTable"
import { CoverSet } from "../../cover/CoverSet/CoverSet"
import { COVER } from "../../cover/demo/cover"
import { GENERIC } from "../../cover/demo/shops"
import { DESIGN_INSETS, DesignSurface, DesignTable, RULER_INSETS } from "../../design/DesignSurface/DesignSurface"
import { spreadAt } from "../../design/demo/spreads"
import { DEFAULT_VIEWS, viewsFrom } from "../../design/demo/state"
import { type Insets, Table, type TableProps } from "../Table/Table"
import type { FrameMode } from "./state"

/** Room the spread in Arrange keeps clear (the table stands still; `SpreadOnTable` places the paper itself). */
export const SPREAD_INSETS: Insets = { top: 56, right: 56, bottom: 120, left: 56 }

/** The table's status line, its top and the drag that walks its samples (`Table`). */
type TableLine = Pick<TableProps, "status" | "statusTop" | "onDrag" | "bars">

/** Design's views as the bar opens them: grid, guides, snap. */
const DESIGN_VIEWS: ReadonlySet<Key> = new Set(DEFAULT_VIEWS)

/** The whole book: the flatplan of the sample book (`spread-list-panel` / `Book`). A click on a spread opens it. */
export function BookOnTable({
  book = BOOK,
  mode = "arrange",
  onOpen,
}: {
  book?: SampleBook
  mode?: FrameMode
  onOpen?: (index: number) => void
}) {
  return <Flatplan book={book} mode={mode} onOpen={onOpen ?? (() => undefined)} />
}

/** A spread in Arrange: the book's spread in focus (pages 7–8) on the still table (`pasteboard-workspace` / `Spread`),
 *  the bar under it. */
export function SpreadPlace({
  book = BOOK,
  index = FOCUS,
  ...line
}: TableLine & { book?: SampleBook; index?: number }) {
  return (
    <Table insets={SPREAD_INSETS} camera={false} {...line}>
      <SpreadOnTable book={book} index={index} />
    </Table>
  )
}

/** Design at rest: the spread in focus on Design's lighter table, nothing selected, the camera at Fit (86 %) with the
 *  bar's views (grid, guides, snap, rulers) as they stand. */
export function DesignPlace({ views, ...line }: TableLine & { views: ReadonlySet<Key> }) {
  const spread = spreadAt(FOCUS)
  const shown = viewsFrom(views)
  return (
    <DesignTable pages={spread.pages}>
      <Table insets={shown.has("rulers") ? RULER_INSETS : DESIGN_INSETS} {...line}>
        <DesignSurface spread={spread} view={shown} />
      </Table>
    </DesignTable>
  )
}

/** The cover: back, spine and front of the sample book's cover as the Cover screen sets them (`cover-editor` /
 *  `Cover`). */
export function CoverOnTable({ pages = BOOK.pages }: { pages?: number }) {
  return <CoverSet cover={COVER} pages={pages} shop={GENERIC} />
}

/** The table for a view, with the bars over it (the spread's bar) when the place is a spread. */
export function viewTable(
  view: "book" | "spread" | "cover",
  mode: FrameMode,
  opts: TableLine & { book?: SampleBook; views?: ReadonlySet<Key>; onOpen?: (index: number) => void } = {},
): ReactNode {
  const { book, views, onOpen, ...line } = opts
  if (view === "cover") return <CoverOnTable pages={book?.pages} />
  if (view === "book") return <BookOnTable book={book} mode={mode} onOpen={onOpen} />
  return mode === "design" ? (
    <DesignPlace views={views ?? DESIGN_VIEWS} {...line} />
  ) : (
    <SpreadPlace book={book} {...line} />
  )
}
