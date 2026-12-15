import { getSpreadPageCount } from './geometry/spreadSize'
import { mergeGridLevels } from './grid/layoutGrid'
import { omitKey } from './omitKey'
import { realign, realignResolvedGrids } from './ops/grid'
import type { Guide } from './ops/guides'
import type {
  Book,
  Frame,
  ParentOverrides,
  ParentSpread,
  Spread,
} from './schema'
import { spreadParent } from './spreadParent'
import { isTextFrame } from './text/resolveText'
import { updateSpread } from './update'

/** Where a resolved item comes from: the parent, a spread-local copy of a parent item, or the spread itself. */
export type ParentLayer = 'parent' | 'override' | 'spread'

export interface ResolvedFrame {
  frame: Frame
  layer: ParentLayer
}

export interface ResolvedGuide {
  guide: Guide
  layer: ParentLayer
}

export { spreadParent }

/** Spread index a parent edits and paints at: any value below 0 is two pages. */
export const PARENT_SPREAD_INDEX = -1

const parentViews = new WeakMap<ParentSpread, Spread>()

/**
 * A parent as a spread (its items, guides and partial grid, no parent of its
 * own) so Masters mode edits and paints it through the spread paths. One view
 * per parent object: paint caches key on its identity.
 */
export function parentAsSpread(parent: ParentSpread): Spread {
  const cached = parentViews.get(parent)
  if (cached !== undefined) {
    return cached
  }
  const view: Spread = {
    id: parent.id,
    parentId: null,
    frames: parent.frames,
    guides: parent.guides,
    ...(parent.layoutGrid === undefined
      ? {}
      : { layoutGrid: parent.layoutGrid }),
  }
  parentViews.set(parent, view)
  return view
}

/** The spread with `id` and its index, else the parent with `id` as a spread. */
export function editableSpread(
  book: Book,
  id: string,
): { spread: Spread; index: number } | undefined {
  const index = book.spreads.findIndex((spread) => spread.id === id)
  const spread = book.spreads[index]
  if (spread !== undefined) {
    return { spread, index }
  }
  const parent = book.parents?.find((item) => item.id === id)
  return parent === undefined
    ? undefined
    : { spread: parentAsSpread(parent), index: PARENT_SPREAD_INDEX }
}

/** First `Master <letter>` (A–Z, then numbered) no parent is named. */
function nextParentName(parents: readonly ParentSpread[]): string {
  const taken = new Set(parents.map((parent) => parent.name))
  for (let n = 0; ; n += 1) {
    const suffix = n < 26 ? String.fromCharCode(65 + n) : String(n - 25)
    const name = `Master ${suffix}`
    if (!taken.has(name)) {
      return name
    }
  }
}

/** First `parent-<n>` used by no spread and no parent. */
export function nextParentId(book: Book): string {
  let n = (book.parents?.length ?? 0) + 1
  while (editableSpread(book, `parent-${String(n)}`) !== undefined) {
    n += 1
  }
  return `parent-${String(n)}`
}

/** A letter as a spreadsheet column counts: `A` = 1 … `Z` = 26, `AA` = 27. */
function letterValue(letter: string): number {
  let value = 0
  for (const char of letter) {
    value = value * 26 + char.charCodeAt(0) - 64
  }
  return value
}

/** The letter of column `n` (≥ 1): 1 → `A`, 26 → `Z`, 27 → `AA`. */
function letterOf(n: number): string {
  let out = ''
  for (let rest = n; rest > 0; rest = Math.floor((rest - 1) / 26)) {
    out = String.fromCharCode(65 + ((rest - 1) % 26)) + out
  }
  return out
}

/**
 * The letter a parent reads: the stored one, else its place in the book's
 * list (A, B, …); a parent not in the list reads the place after the last.
 */
export function parentLetter(book: Book, parent: ParentSpread): string {
  if (parent.letter !== undefined) {
    return parent.letter
  }
  const parents = book.parents ?? []
  const index = parents.findIndex((item) => item.id === parent.id)
  return letterOf((index === -1 ? parents.length : index) + 1)
}

/** The letter after the highest one any parent reads: `A` first; after `Z`, `AA`. */
export function nextParentLetter(book: Book): string {
  const values = (book.parents ?? []).map((parent) =>
    letterValue(parentLetter(book, parent)),
  )
  return letterOf(Math.max(0, ...values) + 1)
}

/** Every parent without a stored letter stores the one it reads now. */
function storeParentLetters(book: Book): readonly ParentSpread[] {
  return (book.parents ?? []).map((parent) =>
    parent.letter === undefined
      ? { ...parent, letter: parentLetter(book, parent) }
      : parent,
  )
}

/** `addParent` fields only the new tree sends; without them the result is the old one. */
export interface AddParentOptions {
  /** The new parent's name instead of the next free `Master <letter>`. */
  readonly name?: string
  /** Store letters: every parent without one first, then the new one's `nextParentLetter`. */
  readonly letter?: true
}

/** New empty parent at the end of the list; an `id` taken by a spread or parent leaves the book. */
export function addParent(
  book: Book,
  id = nextParentId(book),
  options: AddParentOptions = {},
): Book {
  if (editableSpread(book, id) !== undefined) {
    return book
  }
  const lettered = options.letter === true
  const parents = lettered ? storeParentLetters(book) : (book.parents ?? [])
  const parent: ParentSpread = {
    id,
    name: options.name ?? nextParentName(parents),
    ...(lettered ? { letter: nextParentLetter(book) } : {}),
    frames: [],
    guides: [],
  }
  return { ...book, parents: [...parents, parent] }
}

/**
 * The book with a default parent: a `defaultParentId` naming a parent
 * leaves the book; else a new empty parent becomes the default. It changes
 * no grid, frame or guide, so nothing re-aligns.
 */
export function ensureDefaultParent(book: Book): Book {
  if (book.parents?.some((parent) => parent.id === book.defaultParentId)) {
    return book
  }
  const id = nextParentId(book)
  return { ...addParent(book, id), defaultParentId: id }
}

/** Parent `id` replaced by `update(parent)`; an unknown id or the same object leaves the book. */
export function updateParentSpread(
  book: Book,
  id: string,
  update: (parent: ParentSpread) => ParentSpread,
): Book {
  if (book.parents === undefined) {
    return book
  }
  const index = book.parents.findIndex((parent) => parent.id === id)
  const current = book.parents[index]
  if (current === undefined) {
    return book
  }
  const next = update(current)
  if (next === current) {
    return book
  }
  const parents = book.parents.slice()
  parents[index] = next
  return { ...book, parents }
}

/** Trimmed, non-empty name; the same or a blank name leaves the book. */
export function renameParent(book: Book, id: string, name: string): Book {
  const next = name.trim()
  return updateParentSpread(book, id, (current) =>
    next === '' || next === current.name ? current : { ...current, name: next },
  )
}

/**
 * Delete a parent: spreads that stored its id fall back to None (with
 * `to: 'default'`, to the book default, and every other parent first stores
 * the letter it reads so the letters after it stay), and the spreads whose
 * grid changes re-align. The book default is never deleted.
 */
export function removeParent(book: Book, id: string, to?: 'default'): Book {
  if (id === book.defaultParentId || !book.parents?.some((p) => p.id === id)) {
    return book
  }
  const toDefault = to === 'default'
  const parents = toDefault ? storeParentLetters(book) : book.parents
  const next: Book = {
    ...book,
    parents: parents.filter((parent) => parent.id !== id),
  }
  // Stored like setSpreadParent: absent already means None without a default.
  const fallBack = (spread: Spread): Spread =>
    toDefault || next.defaultParentId === undefined
      ? omitKey(spread, 'parentId')
      : { ...spread, parentId: null }
  next.spreads = book.spreads.map((spread) =>
    spread.parentId === id ? fallBack(spread) : spread,
  )
  return realignResolvedGrids(book, keepOverridesOnParentChange(book, next))
}

/**
 * The book default parent (`null` = none, only for a book without
 * parents); an unknown id or the current default leaves the book. Stored
 * `parentId` values stay; the spreads whose grid changes re-align.
 */
export function setDefaultParent(book: Book, id: string | null): Book {
  const known =
    id === null
      ? (book.parents?.length ?? 0) === 0
      : book.parents?.some((parent) => parent.id === id) === true
  if ((id ?? undefined) === book.defaultParentId || !known) {
    return book
  }
  const next =
    id === null
      ? omitKey(book, 'defaultParentId')
      : { ...book, defaultParentId: id }
  return realignResolvedGrids(book, keepOverridesOnParentChange(book, next))
}

/** Grid chain: book grid → parent partial grid → spread override. */
export function resolveParentGrid(
  book: Book,
  spread: Spread,
): Book['layoutGrid'] {
  return mergeGridLevels(book.layoutGrid, [
    spreadParent(book, spread)?.layoutGrid,
    spread.layoutGrid,
  ])
}

/** Parent ids the spread hides or replaces with a local copy. */
function suppressedIds(spread: Spread): ReadonlySet<string | undefined> {
  const overrides = spread.parentOverrides
  return new Set(
    [
      overrides?.hiddenIds,
      overrides?.frames?.map((copy) => copy.overridesId),
      overrides?.guides?.map((copy) => copy.overridesId),
    ].flat(),
  )
}

function byZ<T extends Frame>(frames: readonly T[]): T[] {
  return frames.toSorted((a, b) => a.z - b.z)
}

/**
 * Paint order (bottom first): parent frames minus hidden / overridden, then
 * the spread's local copies, then the spread's own frames; each layer by `z`.
 */
export function resolveParentFrames(
  book: Book,
  spread: Spread,
): ResolvedFrame[] {
  const suppressed = suppressedIds(spread)
  const inherited = (spreadParent(book, spread)?.frames ?? []).filter(
    (frame) => !suppressed.has(frame.id),
  )
  return [
    ...byZ(inherited).map((frame) => ({ frame, layer: 'parent' as const })),
    ...byZ(spread.parentOverrides?.frames ?? []).map((frame) => ({
      frame,
      layer: 'override' as const,
    })),
    ...byZ(spread.frames).map((frame) => ({ frame, layer: 'spread' as const })),
  ]
}

/** Parent guides minus hidden / overridden, then local copies, then the spread's own. */
export function resolveParentGuides(
  book: Book,
  spread: Spread,
): ResolvedGuide[] {
  const suppressed = suppressedIds(spread)
  const inherited = (spreadParent(book, spread)?.guides ?? []).filter(
    (guide) => !suppressed.has(guide.id),
  )
  return [
    ...inherited.map((guide) => ({ guide, layer: 'parent' as const })),
    ...(spread.parentOverrides?.guides ?? []).map((guide) => ({
      guide,
      layer: 'override' as const,
    })),
    ...(spread.guides ?? []).map((guide) => ({
      guide,
      layer: 'spread' as const,
    })),
  ]
}

/** First `copy-<n>` not in `taken`. */
function nextCopyId(taken: ReadonlySet<string | undefined>): string {
  let n = 1
  while (taken.has(`copy-${String(n)}`)) {
    n += 1
  }
  return `copy-${String(n)}`
}

/** `parentOverrides` = `next` minus empty lists; nothing left → the field is gone. */
function withOverrides(spread: Spread, next: ParentOverrides): Spread {
  const kept: ParentOverrides = {}
  if (next.hiddenIds !== undefined && next.hiddenIds.length > 0) {
    kept.hiddenIds = next.hiddenIds
  }
  if (next.frames !== undefined && next.frames.length > 0) {
    kept.frames = next.frames
  }
  if (next.guides !== undefined && next.guides.length > 0) {
    kept.guides = next.guides
  }
  const rest = omitKey(spread, 'parentOverrides')
  return Object.keys(kept).length === 0
    ? rest
    : { ...rest, parentOverrides: kept }
}

/**
 * Copy the resolved parent item `parentItemId` into the spread's local copies
 * (`id`, else the first free `copy-<n>`); the resolver then paints the copy
 * instead. An unknown, hidden or already overridden item or a taken `id`
 * leaves the book.
 */
function overrideParentItem(
  book: Book,
  spreadId: string,
  parentItemId: string,
  id: string | undefined,
  kind: 'frames' | 'guides',
  placed?: { id: string },
): Book {
  return updateSpread(book, spreadId, (spread) => {
    const items: readonly { id: string }[] =
      spreadParent(book, spread)?.[kind] ?? []
    const source = placed ?? items.find((item) => item.id === parentItemId)
    if (source === undefined || suppressedIds(spread).has(parentItemId)) {
      return spread
    }
    const overrides = spread.parentOverrides ?? {}
    const own: readonly { id: string }[] =
      kind === 'frames' ? spread.frames : (spread.guides ?? [])
    const taken = new Set(
      [...items, ...own, ...(overrides[kind] ?? [])].map((item) => item.id),
    )
    const copyId = id ?? nextCopyId(taken)
    if (taken.has(copyId)) {
      return spread
    }
    const copy = {
      ...source,
      id: copyId,
      overridesId: parentItemId,
    }
    return {
      ...spread,
      parentOverrides: {
        ...overrides,
        [kind]: [...(overrides[kind] ?? []), copy],
      },
    }
  })
}

/**
 * The text frame page-number item `itemId` of the spread's parent becomes on
 * the spread: the folio's box in spread mm (as `spreadFolios` draws it; a
 * single page 1 starts at x 0) and align, caption style, the live tag
 * `{page}`. No such item, or one on none of the spread's pages → undefined.
 */
function folioFrame(
  book: Book,
  spreadIndex: number,
  itemId: string,
): Frame | undefined {
  const spread = book.spreads[spreadIndex]
  const item =
    spread === undefined
      ? undefined
      : spreadParent(book, spread)?.pageNumbers?.find(
          (candidate) => candidate.id === itemId,
        )
  if (item === undefined) {
    return undefined
  }
  const pageWidth = book.settings.trim.widthMm
  const onRight = item.rect.x >= pageWidth
  const single = getSpreadPageCount(spreadIndex, book.spreads.length) === 1
  // A single spread is page 1 (right) or the last page (left).
  if (single && onRight !== (spreadIndex === 0)) {
    return undefined
  }
  return {
    id: itemId,
    rect: {
      ...item.rect,
      x: item.rect.x - (single && onRight ? pageWidth : 0),
    },
    z: 0,
    kind: 'text',
    content: { type: 'template', template: '{page}' },
    styleId: 'caption',
    align: item.align ?? 'left',
  }
}

/**
 * Override a parent frame on the spread: a local copy the spread edits on its
 * own. A page-number item's copy is its folio as a live `{page}` text frame.
 */
export function overrideParentFrame(
  book: Book,
  spreadId: string,
  parentFrameId: string,
  id?: string,
): Book {
  const spreadIndex = book.spreads.findIndex((s) => s.id === spreadId)
  return overrideParentItem(
    book,
    spreadId,
    parentFrameId,
    id,
    'frames',
    folioFrame(book, spreadIndex, parentFrameId),
  )
}

/**
 * Override a parent guide on the spread: a local copy the spread edits on its
 * own, in the spread's mm as `viewGuides` shows it. A guide off the spread's
 * page leaves the book.
 */
export function overrideParentGuide(
  book: Book,
  spreadId: string,
  parentGuideId: string,
  id?: string,
): Book {
  const spreadIndex = book.spreads.findIndex((s) => s.id === spreadId)
  const spread = book.spreads[spreadIndex]
  const source =
    spread === undefined
      ? undefined
      : spreadParent(book, spread)?.guides.find((g) => g.id === parentGuideId)
  const placed =
    source === undefined ? undefined : onSpreadPage(book, spreadIndex, source)
  return placed === undefined
    ? book
    : overrideParentItem(book, spreadId, parentGuideId, id, 'guides', placed)
}

/** Overrides without the copies and the hidden entry of `parentItemId`. */
function withoutItem(
  overrides: ParentOverrides,
  parentItemId: string,
): ParentOverrides {
  const other = ({ overridesId }: { overridesId: string }) =>
    overridesId !== parentItemId
  return {
    hiddenIds: overrides.hiddenIds?.filter((id) => id !== parentItemId),
    frames: overrides.frames?.filter(other),
    guides: overrides.guides?.filter(other),
  }
}

/**
 * Hide a parent frame, guide or page-number item on the spread ("not on
 * this spread"): its copy, if any, goes and the id joins `hiddenIds`. An
 * id that is neither a parent item nor copied, or one already hidden,
 * leaves the book.
 */
export function hideParentItem(
  book: Book,
  spreadId: string,
  parentItemId: string,
): Book {
  return updateSpread(book, spreadId, (spread) => {
    const overrides = spread.parentOverrides ?? {}
    const parent = spreadParent(book, spread)
    const copied = [
      ...(overrides.frames ?? []),
      ...(overrides.guides ?? []),
    ].some((copy) => copy.overridesId === parentItemId)
    const inherited = [parent?.frames, parent?.guides, parent?.pageNumbers]
      .flat()
      .some((item) => item?.id === parentItemId)
    const hidden = overrides.hiddenIds?.includes(parentItemId) === true
    if (!copied && (hidden || !inherited)) {
      return spread
    }
    const next = withoutItem(overrides, parentItemId)
    return withOverrides(spread, {
      ...next,
      hiddenIds: [...(next.hiddenIds ?? []), parentItemId],
    })
  })
}

/** Back to the parent for one item: its copy and hidden entry go. Untouched → unchanged. */
export function resetParentItem(
  book: Book,
  spreadId: string,
  parentItemId: string,
): Book {
  return updateSpread(book, spreadId, (spread) =>
    spread.parentOverrides === undefined ||
    !suppressedIds(spread).has(parentItemId)
      ? spread
      : withOverrides(
          spread,
          withoutItem(spread.parentOverrides, parentItemId),
        ),
  )
}

/** Back to the parent for every item: `parentOverrides` goes. */
export function resetSpreadToParent(book: Book, spreadId: string): Book {
  return updateSpread(book, spreadId, (spread) =>
    spread.parentOverrides === undefined
      ? spread
      : omitKey(spread, 'parentOverrides'),
  )
}

/** `id`, else a free `copy-<n>` when it is taken; the result joins `taken`. */
function ownId(id: string, taken: Set<string | undefined>): string {
  const free = taken.has(id) ? nextCopyId(taken) : id
  taken.add(free)
  return free
}

/** `item` without `overridesId`, renamed to a free `copy-<n>` when its id is taken. */
function asOwn<T extends { id: string; overridesId: string }>(
  item: T,
  taken: Set<string>,
): Omit<T, 'overridesId'> {
  return { ...omitKey(item, 'overridesId'), id: ownId(item.id, taken) }
}

/**
 * `frames` (in paint order) as own frames beneath every frame of `own`,
 * relative order kept: z just under the lowest own z, or their own z when
 * the spread has no frame; ids `taken` are renamed.
 */
function beneathOwn(
  frames: readonly Frame[],
  own: readonly Frame[],
  taken: Set<string | undefined>,
): Frame[] {
  const bottom = Math.min(...own.map((frame) => frame.z))
  return frames.map((frame, rank) => ({
    ...frame,
    id: ownId(frame.id, taken),
    z: own.length === 0 ? frame.z : bottom - frames.length + rank,
  }))
}

/**
 * Keep the spread's work when its parent changes: local copies become own
 * frames beneath every own frame (relative order kept; the template goes),
 * copied guides become own guides and hidden ids are dropped.
 */
export function keepOverridesAsOwn(spread: Spread): Spread {
  const overrides = spread.parentOverrides
  if (overrides === undefined) {
    return spread
  }
  let next = omitKey(spread, 'parentOverrides')
  const copies = byZ(overrides.frames ?? [])
  if (copies.length > 0) {
    const taken = new Set(spread.frames.map((frame) => frame.id))
    const frames = beneathOwn(
      copies.map((copy) => omitKey(copy, 'overridesId')),
      spread.frames,
      taken,
    )
    next = omitKey(
      { ...next, frames: [...frames, ...spread.frames] },
      'templateId',
    )
  }
  const guides = overrides.guides ?? []
  if (guides.length > 0) {
    const own = next.guides ?? []
    const taken = new Set(own.map((guide) => guide.id))
    next = {
      ...next,
      guides: [...own, ...guides.map((guide) => asOwn(guide, taken))],
    }
  }
  return next
}

/** `after` with the work kept on every spread whose resolved parent differs from `before`. */
function keepOverridesOnParentChange(before: Book, after: Book): Book {
  const spreads = after.spreads.map((spread, index) => {
    const prev = before.spreads[index]
    return spread.parentOverrides === undefined ||
      (prev !== undefined &&
        spreadParent(before, prev)?.id === spreadParent(after, spread)?.id)
      ? spread
      : keepOverridesAsOwn(spread)
  })
  return spreads.some((spread, index) => spread !== after.spreads[index])
    ? { ...after, spreads }
    : after
}

/** The parent's photo frames (every frame that is not text, empty ones too). */
function parentPhotos(parent: ParentSpread): Frame[] {
  return parent.frames.filter((frame) => !isTextFrame(frame))
}

/**
 * The spread with its parent's photo frames as own frames: the copy where it
 * has one, else the parent's frame (photo and crop with it), beneath its own
 * frames in the order the parent layer painted them; a hidden one is dropped
 * and its id forgotten. An own frame's id, or one a parent text (and so its
 * copies) reads its photo from, is renamed; own texts read own frames only,
 * and copy ids never repeat a parent id. Text copies, guides and their hidden
 * ids stay.
 */
function parentPhotosAsOwn(book: Book, spread: Spread): Spread {
  const parent = spreadParent(book, spread)
  if (parent === undefined) {
    return spread
  }
  const photos = parentPhotos(parent)
  if (photos.length === 0) {
    return spread
  }
  const ids = new Set(photos.map((frame) => frame.id))
  const suppressed = suppressedIds(spread)
  const overrides = spread.parentOverrides ?? {}
  const copies = overrides.frames ?? []
  const painted = byZ([
    ...byZ(photos.filter((frame) => !suppressed.has(frame.id))),
    ...byZ(copies.filter((copy) => ids.has(copy.overridesId))).map((copy) =>
      omitKey(copy, 'overridesId'),
    ),
  ])
  const textCopies = copies.filter((copy) => !ids.has(copy.overridesId))
  const rest = withOverrides(spread, {
    hiddenIds: overrides.hiddenIds?.filter((id) => !ids.has(id)),
    frames: textCopies,
    guides: overrides.guides,
  })
  if (painted.length === 0) {
    return rest
  }
  const taken = new Set([
    ...spread.frames.map((frame) => frame.id),
    ...parent.frames.map((frame) => frame.anchorFrameId),
  ])
  return {
    ...rest,
    frames: [...beneathOwn(painted, spread.frames, taken), ...spread.frames],
  }
}

/**
 * Every parent photo frame (empty ones too) leaves its parent for the spreads
 * that take the parent (`parentPhotosAsOwn`); texts, guides, the grid and
 * page numbers stay. Nothing moves on any page while no parent text, text
 * copy or page number painted above one of those photos. A spread `realign`
 * would change with the extra frames loses its template (it reads Custom);
 * one it leaves alone keeps it. A book without parent photos is returned as is.
 */
export function parentPhotosToSpreads(book: Book): Book {
  const parents = book.parents ?? []
  if (parents.every((parent) => parentPhotos(parent).length === 0)) {
    return book
  }
  const grown: string[] = []
  const spreads = book.spreads.map((spread) => {
    const moved = parentPhotosAsOwn(book, spread)
    if (moved.frames !== spread.frames) {
      grown.push(spread.id)
    }
    return moved
  })
  const next: Book = {
    ...book,
    parents: parents.map((parent) =>
      parentPhotos(parent).length === 0
        ? parent
        : { ...parent, frames: parent.frames.filter(isTextFrame) },
    ),
    spreads,
  }
  const realigned = realign(next, grown)
  return {
    ...next,
    spreads: spreads.map((spread, index) =>
      realigned.spreads[index] === spread
        ? spread
        : omitKey(spread, 'templateId'),
    ),
  }
}

/** A parent guide (two-page mm) on this spread's page, or `undefined` when off it. */
function onPage(
  guide: Guide,
  shiftMm: number,
  widthMm: number,
): Guide | undefined {
  if (guide.orientation === 'horizontal') {
    return guide
  }
  const offsetMm = guide.offsetMm - shiftMm
  if (offsetMm < 0 || offsetMm > widthMm) {
    return undefined
  }
  return shiftMm === 0 ? guide : { ...guide, offsetMm }
}

/**
 * `onPage` with the page shift and width `viewGuides` uses for `spreadIndex`:
 * the guide in the spread's own mm, or undefined off its page.
 */
export function onSpreadPage(
  book: Book,
  spreadIndex: number,
  guide: Guide,
): Guide | undefined {
  const trimWidthMm = book.settings.trim.widthMm
  const single = getSpreadPageCount(spreadIndex, book.spreads.length) === 1
  const shiftMm = single && spreadIndex === 0 ? trimWidthMm : 0
  return onPage(guide, shiftMm, single ? trimWidthMm : trimWidthMm * 2)
}

interface ViewGuidesEntry {
  parentGuides: Guide[] | undefined
  trimWidthMm: number
  spreadIndex: number
  spreadCount: number
  result: readonly ResolvedGuide[]
}

const viewGuidesCache = new WeakMap<Spread, ViewGuidesEntry>()

/**
 * Guides a spread shows, in its own mm: `resolveParentGuides` with the parent
 * layer moved onto the page. A single first page (right) shows parent verticals
 * from the trim width on; a single last page (left) up to it. Cached per spread
 * object, so an unrelated edit returns the same array.
 */
export function viewGuides(
  book: Book,
  spreadIndex: number,
  spread: Spread | undefined = book.spreads[spreadIndex],
): readonly ResolvedGuide[] {
  if (spread === undefined) {
    return []
  }
  const parentGuides = spreadParent(book, spread)?.guides
  const trimWidthMm = book.settings.trim.widthMm
  const spreadCount = book.spreads.length
  const hit = viewGuidesCache.get(spread)
  if (
    hit !== undefined &&
    hit.parentGuides === parentGuides &&
    hit.trimWidthMm === trimWidthMm &&
    hit.spreadIndex === spreadIndex &&
    hit.spreadCount === spreadCount
  ) {
    return hit.result
  }
  const single = getSpreadPageCount(spreadIndex, spreadCount) === 1
  const shiftMm = single && spreadIndex === 0 ? trimWidthMm : 0
  const widthMm = single ? trimWidthMm : trimWidthMm * 2
  const result = resolveParentGuides(book, spread).flatMap((item) => {
    if (item.layer !== 'parent') {
      return [item]
    }
    const guide = onPage(item.guide, shiftMm, widthMm)
    return guide === undefined ? [] : [{ guide, layer: item.layer }]
  })
  viewGuidesCache.set(spread, {
    parentGuides,
    trimWidthMm,
    spreadIndex,
    spreadCount,
    result,
  })
  return result
}
