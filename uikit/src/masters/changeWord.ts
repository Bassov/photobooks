/* The words of `Changed on this spread` (rd-masters Spec 4.5, M14; hand-off 4.5 "The list"). Designer decision
   (today's engine keeps a changed item as a copy, so the two can be told apart by comparing it with the master's):
   place, size or angle differ → `moved`; text, style or alignment differ → `edited`; both → `moved, edited`;
   nothing differs yet → `changed` (the hand-off's spare word). A hidden item reads `hidden`. Order, as today: the
   changed items in the master's order, then the hidden ones. Pure; kit only: the product keeps its own. */

/** What a master's item looks like, on its master or as the spread's copy. Place and size are fractions of the
 *  spread, the angle degrees. */
export interface ItemLook {
  x: number
  y: number
  w: number
  h: number
  angle: number
  text: string
  style: string
  align: string
}

/** The word of a changed item. */
export type ChangeWord = "moved" | "edited" | "moved, edited" | "changed"

/** A row's word: a changed item's, or `hidden`. */
export type RowWord = ChangeWord | "hidden"

/** Fractions of the spread closer than this are the same place (a copy is a copy: only arithmetic noise). */
const SAME = 1e-9

const near = (a: number, b: number) => Math.abs(a - b) <= SAME

/** Whether the copy stands elsewhere, has another size or another angle. */
export const isMoved = (master: ItemLook, copy: ItemLook): boolean =>
  !near(master.x, copy.x) ||
  !near(master.y, copy.y) ||
  !near(master.w, copy.w) ||
  !near(master.h, copy.h) ||
  !near(master.angle, copy.angle)

/** Whether the copy says something else or says it otherwise. */
export const isEdited = (master: ItemLook, copy: ItemLook): boolean =>
  master.text !== copy.text || master.style !== copy.style || master.align !== copy.align

/** The word of a changed item by what differs from its master's. */
export function changeWord(master: ItemLook, copy: ItemLook): ChangeWord {
  const moved = isMoved(master, copy)
  const edited = isEdited(master, copy)
  if (moved && edited) return "moved, edited"
  if (moved) return "moved"
  if (edited) return "edited"
  return "changed"
}

/** What a master's item is, for its row's name. */
export interface ItemKind {
  /** A running head, a page number, the chapter title, or a text with no part of its own. */
  kind: "head" | "number" | "title" | "text"
  side: "l" | "r"
}

/** A row's name: `Running head, left`, `Page number, right`, `Chapter title`, `Text, left`. */
export function itemName({ kind, side }: ItemKind): string {
  if (kind === "title") return "Chapter title"
  const page = side === "r" ? "right" : "left"
  if (kind === "head") return `Running head, ${page}`
  if (kind === "number") return `Page number, ${page}`
  return `Text, ${page}`
}

/** A guide a master adds (M15), as its master has it: across the spread (`h`, mm from the spread's top) or down
 *  it (`v`, mm from its page's left edge). */
export interface GuideKind {
  axis: "v" | "h"
  mm: number
}

/** A guide's row name (Spec 4.5): `Guide at 14 mm, across` / `Guide at 30 mm, down`; one decimal when not whole. */
export function guideName({ axis, mm }: GuideKind): string {
  return `Guide at ${String(Math.round(mm * 10) / 10)} mm, ${axis === "h" ? "across" : "down"}`
}

/** A changed guide's word: `moved` once it stands elsewhere than its master's (fractions of the spread), else
 *  `changed` (Spec 4.5, as an item's). */
export const guideWord = (master: number, at: number): ChangeWord => (near(master, at) ? "changed" : "moved")

/** A row of the list: the item, its name and its word. */
export interface ChangeRow {
  id: string
  what: string
  how: RowWord
}

/** The list: the changed items in the master's order, then the hidden ones, then the guides (Spec 4.5). `how` is
 *  `changed` or `hidden` by id (an id not named follows its master and has no row); `word` tells a changed item's
 *  word, a changed guide brings its own. */
export function changeRows<T extends ItemKind & { id: string }>(
  items: readonly T[],
  how: Readonly<Record<string, "changed" | "hidden">>,
  word: (item: T) => ChangeWord,
  guides: readonly (GuideKind & { id: string; word: ChangeWord })[] = [],
): ChangeRow[] {
  const changed = items.filter((i) => how[i.id] === "changed").map((i) => ({ id: i.id, what: itemName(i), how: word(i) }))
  const hidden = items
    .filter((i) => how[i.id] === "hidden")
    .map((i) => ({ id: i.id, what: itemName(i), how: "hidden" as const }))
  const lines = guides.flatMap((g) => {
    const state = how[g.id]
    return state ? [{ id: g.id, what: guideName(g), how: state === "hidden" ? ("hidden" as const) : g.word }] : []
  })
  return [...changed, ...hidden, ...lines]
}
