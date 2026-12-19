import { useSyncExternalStore } from 'react'
import {
  getSpreadPageCount,
  spreadParent,
  type Book,
  type Frame,
  type Guide,
  type ParentSpread,
  type RectMm,
} from '../../../../core'
import { createFlagStore } from '../../../../editor/flagStore'
import {
  changeRows,
  changeWord,
  guideWord,
  type ChangeRow,
  type ChangeWord,
  type GuideKind,
  type ItemKind,
  type ItemLook,
} from '../../../kitMasters'
import { isTitleAlone } from './itemsModel'

/** A master's item as the list names it, and how it looks on its master (none for a copy whose item is gone). */
interface Item extends ItemKind {
  id: string
  kind: 'head' | 'number' | 'text'
  look: ItemLook | null
}

/** Where a spread's pages lie: a page's width and, on a spread of one page, its side. */
interface Placing {
  pageMm: number
  single: 'l' | 'r' | null
}

/** A frame's place, size, angle, words, type and alignment, as `changeWord` compares them. */
function lookOf(
  frame: Pick<Frame, 'rect' | 'content' | 'styleId' | 'align' | 'rotationDeg'>,
): ItemLook {
  return {
    x: frame.rect.x,
    y: frame.rect.y,
    w: frame.rect.width,
    h: frame.rect.height,
    angle: frame.rotationDeg ?? 0,
    text: JSON.stringify(frame.content ?? null),
    style: frame.styleId ?? '',
    align: frame.align ?? 'left',
  }
}

function sideOf(rect: RectMm, at: Placing): 'l' | 'r' {
  if (at.single !== null) return at.single
  return rect.x + rect.width / 2 >= at.pageMm ? 'r' : 'l'
}

/** A master's text: a lone live `Title` is a running head (as `itemsModel`'s names). */
function kindOf(frame: Frame): 'head' | 'text' {
  const content = frame.content
  return content?.type === 'template' && isTitleAlone(content.template)
    ? 'head'
    : 'text'
}

/** The master's page numbers on the spread's pages, as the spread's copy of one starts (`{page}`, caption, the
 *  folio's box and alignment; a single right page starts at 0). With the master's numbers off it has none. */
function numbersOf(parent: ParentSpread, at: Placing): Item[] {
  return (parent.pageNumbers ?? []).flatMap((folio): Item[] => {
    const side = folio.rect.x >= at.pageMm ? 'r' : 'l'
    if (at.single !== null && at.single !== side) return []
    const shift = at.single === 'r' ? at.pageMm : 0
    const look = lookOf({
      rect: { ...folio.rect, x: folio.rect.x - shift },
      content: { type: 'template', template: '{page}' },
      styleId: 'caption',
      align: folio.align ?? 'left',
    })
    return [{ id: folio.id, kind: 'number', side, look }]
  })
}

/** The master's items in its order: its texts top first (the engine's list), then its page numbers. */
function itemsOf(parent: ParentSpread, at: Placing): Item[] {
  const texts = parent.frames
    .filter((f) => f.kind === 'text')
    .toSorted((a, b) => b.z - a.z)
    .map((f): Item => ({
      id: f.id,
      kind: kindOf(f),
      side: sideOf(f.rect, at),
      look: lookOf(f),
    }))
  return [...texts, ...numbersOf(parent, at)]
}

/** Vertical guides first, then across; each by place (the engine's list). */
function byPlace<T extends Guide>(guides: readonly T[]): T[] {
  return guides.toSorted(
    (a, b) =>
      Number(a.orientation === 'horizontal') -
        Number(b.orientation === 'horizontal') || a.offsetMm - b.offsetMm,
  )
}

function axisOf(g: Guide): GuideKind['axis'] {
  return g.orientation === 'horizontal' ? 'h' : 'v'
}

/** A master's numbers turned off keep a spread's change of one, not listed (Spec rd-prod-w4 §8 P33a). */
function isFolioOf(parent: ParentSpread, id: string): boolean {
  return id === `${parent.id}-pn-l` || id === `${parent.id}-pn-r`
}

function rowsOf(book: Book, index: number): ChangeRow[] {
  const spread = book.spreads[index]
  const parent = spread === undefined ? undefined : spreadParent(book, spread)
  const overrides = spread?.parentOverrides
  if (parent === undefined || overrides === undefined) return []
  const pageMm = book.settings.trim.widthMm
  const at: Placing = {
    pageMm,
    single:
      getSpreadPageCount(index, book.spreads.length) === 1
        ? index === 0
          ? 'r'
          : 'l'
        : null,
  }
  const items = itemsOf(parent, at)
  const known = new Set(items.map((i) => i.id))
  const copies = new Map(
    (overrides.frames ?? []).map((c) => [c.overridesId, c]),
  )
  const how: Record<string, 'changed' | 'hidden'> = {}
  for (const id of overrides.hiddenIds ?? []) how[id] = 'hidden'
  for (const id of copies.keys()) how[id] = 'changed'
  for (const g of overrides.guides ?? []) how[g.overridesId] = 'changed'
  // a copy whose master's item is gone stays the spread's: listed (and counted) as a text
  const orphans = [...copies.values()]
    .filter(
      (c) => !known.has(c.overridesId) && !isFolioOf(parent, c.overridesId),
    )
    .map((c): Item => ({
      id: c.overridesId,
      kind: 'text',
      side: sideOf(c.rect, at),
      look: null,
    }))
  // only a changed item is asked, so its copy is there
  const word = (item: Item): ChangeWord => {
    const copy = copies.get(item.id)
    return item.look === null || copy === undefined
      ? 'changed'
      : changeWord(item.look, lookOf(copy))
  }
  const guideCopies = new Map(
    (overrides.guides ?? []).map((c) => [c.overridesId, c]),
  )
  const masterGuides = byPlace(parent.guides).map((g) => {
    const copy = guideCopies.get(g.id)
    return {
      id: g.id,
      axis: axisOf(g),
      mm: g.offsetMm,
      word:
        copy === undefined
          ? ('changed' as const)
          : guideWord(g.offsetMm, copy.offsetMm),
    }
  })
  const masterIds = new Set(parent.guides.map((g) => g.id))
  const lostGuides = byPlace(overrides.guides ?? [])
    .filter((c) => !masterIds.has(c.overridesId))
    .map((c) => ({
      id: c.overridesId,
      axis: axisOf(c),
      mm: c.offsetMm,
      word: 'changed' as const,
    }))
  return changeRows([...items, ...orphans], how, word, [
    ...masterGuides,
    ...lostGuides,
  ])
}

const listed = new WeakMap<Book, Map<string, readonly ChangeRow[]>>()

/**
 * `Changed on this spread` (Spec rd-prod-w4 §8 P33b), the one list of a spread's changes to its master: the kit's
 * `changeRows` over the master's items (its texts top first, then its page numbers; a copy whose item is gone
 * after), hidden ones, then its guides. A changed item's word compares the spread's copy with the master's item
 * (`changeWord`), a guide's its place (`guideWord`). Row ids are the master's item ids (`resetParentItem`'s). With
 * the master's numbers off a page number's change is not listed. Empty: no such spread, no master, no change.
 * Once per book and spread: the section, the tag's count and the kept count read the same rows.
 */
export function spreadChanges(
  book: Book,
  spreadId: string,
): readonly ChangeRow[] {
  let byBook = listed.get(book)
  if (byBook === undefined) {
    byBook = new Map()
    listed.set(book, byBook)
  }
  let rows = byBook.get(spreadId)
  if (rows === undefined) {
    rows = rowsOf(
      book,
      book.spreads.findIndex((s) => s.id === spreadId),
    )
    byBook.set(spreadId, rows)
  }
  return rows
}

/** The changed items another master keeps as the spread's own (P31b's count): every row but the hidden ones
 *  (another master forgets them). */
export function keptCount(rows: readonly ChangeRow[]): number {
  return rows.filter((r) => r.how !== 'hidden').length
}

/** The row under the pointer or in focus, by spread: its item shows its 1 px line on the page. */
interface Shown {
  spreadId: string
  id: string
}

const shown = createFlagStore<Shown | null>(null)

/** The section's row `id` of spread `spreadId` is under the pointer or in focus; null: none. */
export function showChange(spreadId: string, id: string | null): void {
  if (id !== null) {
    shown.set({ spreadId, id })
    return
  }
  if (shown.get()?.spreadId === spreadId) shown.set(null)
}

function readShown(): Shown | null {
  return shown.get()
}

/** The master's item whose row is shown on spread `spreadId`, else null. */
export function useShownChange(spreadId: string): string | null {
  const now = useSyncExternalStore(shown.subscribe, readShown)
  return now?.spreadId === spreadId ? now.id : null
}
