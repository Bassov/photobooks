import {
  pageLabel,
  pageNumberPosition,
  parentLetter,
  resolveSpread,
  spreadParent,
  type Book,
  type Frame,
  type ParentSpread,
  type RectMm,
} from '../../../../core'

/** What an item is, named by the kit's `thingOf` (Designer decision, the engine has no kinds): `Page number`,
 *  `Running head` (a lone live `Title`), any other `Text`. */
type Thing = 'head' | 'number' | 'text'

/** One item a master adds to a spread, or the spread's copy of one (Spec rd-prod-w4 §8 P33a). */
export interface ItemBox {
  /** The drawn item: the master's frame, its folio (`<parent>-pn-l`), or the spread's copy. */
  id: string
  /** The master's item it is or copies. */
  parentItemId: string
  thing: Thing
  /** The page its middle stands on. */
  side: 'l' | 'r'
  /** The engine's box, spread mm. */
  rect: RectMm
  /** Degrees about the box's middle. */
  rotation: number
  /** The spread's copy (changed on this spread). */
  own: boolean
}

/** A spread's master items: the master's letter, the spread's pages (`7–8`), its size and the items. */
export interface SpreadItems {
  parentId: string
  letter: string
  pages: string
  widthMm: number
  heightMm: number
  items: ItemBox[]
}

const PAGE_NUMBER_ID = /-pn-([lr])$/

/** A master's page-number item (`<parent>-pn-l`, `-pn-r`). */
function isPageNumberId(id: string): boolean {
  return PAGE_NUMBER_ID.test(id)
}

/** A template that is the book's title alone: Polka's `Title` (`{bookTitle}`) or the old editor's `{title}`. */
export function isTitleAlone(template: string): boolean {
  const words = template.trim()
  return words === '{bookTitle}' || words === '{title}'
}

/** The kind of a master's frame: a text whose only content is the live part `Title` is a running head. */
function thingOfFrame(frame: Frame | undefined): Thing {
  const content = frame?.kind === 'text' ? frame.content : undefined
  return content?.type === 'template' && isTitleAlone(content.template)
    ? 'head'
    : 'text'
}

/** A page's width and, on a spread of one page, its side. */
interface Placing {
  pageMm: number
  single: 'l' | 'r' | null
}

function sideOf(id: string, rect: RectMm, at: Placing): 'l' | 'r' {
  const folio = PAGE_NUMBER_ID.exec(id)?.[1]
  if (folio === 'l' || folio === 'r') return folio
  if (at.single !== null) return at.single
  return rect.x + rect.width / 2 >= at.pageMm ? 'r' : 'l'
}

function box(
  id: string,
  parentItemId: string,
  rect: RectMm,
  at: Placing,
): Pick<ItemBox, 'id' | 'parentItemId' | 'side' | 'rect'> {
  return { id, parentItemId, side: sideOf(parentItemId, rect, at), rect }
}

function thingOf(parent: ParentSpread, parentItemId: string): Thing {
  if (isPageNumberId(parentItemId)) return 'number'
  return thingOfFrame(parent.frames.find((f) => f.id === parentItemId))
}

/**
 * The master items of spread `spreadId` (Spec rd-prod-w4 §8 P33a): its master's texts and page numbers as the engine
 * resolves them (hidden and copied ones are not), then the spread's copies of them. A master's photo frames are
 * none (P30b moves them out). With the master's numbers off, a copied page number is not an item (it comes back
 * with them). Null: no such spread, or it takes no master.
 */
export function spreadItems(book: Book, spreadId: string): SpreadItems | null {
  const index = book.spreads.findIndex((s) => s.id === spreadId)
  const spread = book.spreads[index]
  const parent = spread === undefined ? undefined : spreadParent(book, spread)
  const resolved = resolveSpread(book, spreadId)
  if (spread === undefined || parent === undefined || resolved === undefined) {
    return null
  }
  const pageMm = book.settings.trim.widthMm
  const at: Placing = {
    pageMm,
    single:
      resolved.spreadWidthMm < pageMm * 2 ? (index === 0 ? 'r' : 'l') : null,
  }
  const copies = new Map(
    (spread.parentOverrides?.frames ?? []).map((c) => [c.id, c.overridesId]),
  )
  const numbersOn = pageNumberPosition(parent) !== null
  const texts = resolved.items.flatMap((item): ItemBox[] => {
    if (item.parent !== true || item.text === undefined) return []
    const parentItemId = copies.get(item.frameId) ?? item.frameId
    const own = item.override === true
    if (own && isPageNumberId(parentItemId) && !numbersOn) return []
    return [
      {
        ...box(item.frameId, parentItemId, item.rectMm, at),
        thing: thingOf(parent, parentItemId),
        rotation: item.rotation,
        own,
      },
    ]
  })
  const folios = (resolved.folios ?? []).map((folio): ItemBox => ({
    ...box(folio.id, folio.id, folio.rectMm, at),
    thing: 'number',
    rotation: 0,
    own: false,
  }))
  const items = [...texts, ...folios]
  return {
    parentId: parent.id,
    letter: parentLetter(book, parent),
    pages: pageLabel(index, book.spreads.length),
    widthMm: resolved.spreadWidthMm,
    heightMm: resolved.spreadHeightMm,
    items,
  }
}

/**
 * The item a press at `point` (spread mm) takes, in the product's hit order (`parentHit.ts`): the spread's copies,
 * top first, then the master's items; own frames are passed through. Null: none there.
 */
export function itemAt(
  items: readonly ItemBox[],
  point: { x: number; y: number },
): ItemBox | null {
  const inside = (i: ItemBox) =>
    point.x >= i.rect.x &&
    point.x <= i.rect.x + i.rect.width &&
    point.y >= i.rect.y &&
    point.y <= i.rect.y + i.rect.height
  const copies = items.filter((i) => i.own).reverse()
  return copies.find(inside) ?? items.find((i) => !i.own && inside(i)) ?? null
}

/**
 * What a key does over the items: `true` swallows it (Del or Backspace with only copies picked: nothing is said or
 * deleted); an id opens that item's menu (Shift F10 or the menu key: the one picked copy, else with nothing picked
 * the master's item under the pointer); null leaves it to the editor.
 */
export function keyAction(
  key: { key: string; shiftKey: boolean },
  picks: readonly string[],
  copies: ReadonlySet<string>,
  under: string | null,
): string | true | null {
  const onlyCopies = picks.length > 0 && picks.every((p) => copies.has(p))
  if (key.key === 'Delete' || key.key === 'Backspace') {
    return onlyCopies ? true : null
  }
  if (!(key.shiftKey && key.key === 'F10') && key.key !== 'ContextMenu') {
    return null
  }
  if (picks.length === 0) return under
  return onlyCopies && picks.length === 1 ? (picks[0] ?? null) : null
}
