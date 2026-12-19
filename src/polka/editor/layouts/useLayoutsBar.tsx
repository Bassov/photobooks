import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import {
  getSpreadPageCount,
  isTemplateId,
  layoutId,
  layoutsThatSuit,
  nextShuffle,
  photoAspectClass,
  type AspectClass,
  type Book,
  type Frame,
  type SavedTemplate,
  type Spread,
  type TemplateId,
} from '../../../core'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
  undoBook,
} from '../../../editor/bookStore'
import { leftInFilmstripStatus } from '../../../editor/editorStatus'
import { installLayoutCycleKeys } from '../../../editor/installLayoutCycleKeys'
import {
  applyLayout,
  LAYOUT_PICKER,
  pickerBuiltins,
} from '../../../editor/layoutCatalog'
import { setActiveSpreadId } from '../../../editor/photoRootSession'
import {
  getSavedTemplates,
  subscribeSavedTemplates,
} from '../../../editor/savedTemplates'
import { LayoutPicker, LayoutThumb, Tooltip, TooltipTrigger } from '../../kit'
import { trayWords } from '../frame/status'
import { say } from '../state/toasts'
import { thumbOf, type ThumbLayout } from './thumbs'
import { CUSTOM_ID, customOf, GONE_KEY, goneWords } from './useCustom'

// TEST_FIXTURES_FLAG, the literal check so the deploy build carries no seam
if (import.meta.env.VITE_TEST_FIXTURES === '1') {
  void import('./testing/layoutsTestApi')
}

/** The bar's layouts (Spec rd-prod-w2 §10 P15b): the row of tiles and Shuffle's press. */
export interface LayoutsBar {
  row: ReactNode
  shuffle: () => void
}

/** The kit's bar holds three tiles (`layouts-shuffle` "01"). */
const ROW = 3

/** The toast's key: photos a layout change sent back to the tray. */
export const LEFT_KEY = 'layouts-left'

function readBook(): Book {
  return getBookStoreSnapshot().book
}

/** The photos placed in `frames`, in frame order (a text frame carries none). */
function placedIn(frames: readonly Frame[]): string[] {
  return frames.flatMap((frame) => frame.assetId ?? [])
}

/** The frames of spread `spreadId` in the book now (none when it is gone). */
function framesOf(spreadId: string): Frame[] {
  return getBookStoreSnapshot()
    .book.spreads.filter((s) => s.id === spreadId)
    .flatMap((s) => s.frames)
}

/** The photos by shape; a side of unknown size reads 1, so a photo with no size is square. */
function photosOf(book: Book, assetIds: readonly string[]): AspectClass[] {
  return assetIds.map((assetId) => {
    const asset = book.assets[assetId]
    return photoAspectClass(asset?.widthPx ?? 1, asset?.heightPx ?? 1)
  })
}

/**
 * Takes layout `id` for spread `spreadId`: one undo step of its own (named by the op: `Change the layout`). The
 * engine's rule of a layout change holds (photo and its settings stay, a turn resets, the frame style and text stay);
 * photos left without a frame go back to the tray and a toast says how many.
 */
export function takeLayout(spreadId: string, id: string): void {
  const book = readBook()
  const own = customOf(book, spreadId, getSavedTemplates()) !== null
  const before = placedIn(framesOf(spreadId))
  applyLayout(spreadId, id)
  const after = new Set(placedIn(framesOf(spreadId)))
  const left = before.filter((assetId) => !after.has(assetId)).length
  const tray = trayWords(leftInFilmstripStatus(left))
  if (own && readBook() !== book) {
    // rd-book-1 2.4: the spread's own arrangement is gone; Undo brings it back
    const index = book.spreads.findIndex((s) => s.id === spreadId)
    say({
      key: GONE_KEY,
      text: goneWords(book, index, id),
      ...(left > 0 && { more: tray }),
      undo: undoBook,
    })
  } else if (left > 0) {
    say({ key: LEFT_KEY, text: tray })
  }
}

/** What the row may offer on a spread (M301): the layouts that suit, and the sheet's tile that stands for an id. */
export interface RowLayouts {
  /** The sheet's layouts that suit the photos, best first. */
  suits: TemplateId[]
  /** The sheet's tile id for a built-in id (a near-duplicate merged away reads as the tile kept). */
  shown: (id: string) => string
}

/**
 * The frame count the row offers for `photos` photos among the sheet's `counts`: the same count; none of the ten
 * with it (four or six photos, as pasted frames give): the most the ten hold (Hero + grid's five: four keep every
 * photo, six or more send the rest to the tray). No photo: none.
 */
function rowFrameCount(
  counts: readonly number[],
  photos: number,
): number | null {
  if (photos === 0) return null
  return counts.includes(photos) ? photos : Math.max(...counts)
}

/**
 * The layouts the row may offer (M301, Spec rd-prod-w2-2: the new tree shows the kit's ten): the sheet's ten
 * (`pickerBuiltins`, near-duplicates merged) with as many frames as the spread has photos, or the most frames when
 * none has it (`rowFrameCount`); those that `layoutsThatSuit` ranks for the photos' shapes first, in its order, then
 * the rest in the sheet's order. No photo: none.
 */
export function rowLayouts(
  book: Book,
  index: number,
  spread: Spread,
  photos: readonly AspectClass[],
  saved: readonly SavedTemplate[],
): RowLayouts {
  const { items, aliases } = pickerBuiltins(book, index, spread)
  const shown = (id: string) => aliases.get(id) ?? id
  const count = rowFrameCount(
    items.map((item) => item.rects.length),
    photos.length,
  )
  const ten = items
    .filter((item) => item.rects.length === count)
    .map((item) => item.id)
    .filter(isTemplateId)
  const ranked = layoutsThatSuit(book, index, photos, saved).map((layout) =>
    shown(layoutId(layout)),
  )
  const first = ranked.filter(
    (id, at): id is TemplateId =>
      isTemplateId(id) && ten.includes(id) && ranked.indexOf(id) === at,
  )
  return {
    suits: [...first, ...ten.filter((id) => !first.includes(id))],
    shown,
  }
}

/**
 * A layout's tile as the kit's `book/LayoutThumb` draws it (its door is held back: the part fails the app's strict
 * types): the foundation's thumb, lifting under the pointer, and a plain tooltip 14 px above naming it.
 */
function tile(layout: ThumbLayout, page: boolean, own = false): ReactNode {
  return (
    <TooltipTrigger key={layout.id}>
      <LayoutThumb
        id={layout.id}
        label={layout.name}
        slots={layout.frames}
        page={page}
        // the kit's `book/LayoutThumb` mark of the own arrangement (rd-book-1 2.3)
        data-own={own || undefined}
      />
      <Tooltip label={layout.name} offset={14} />
    </TooltipTrigger>
  )
}

/**
 * The layouts row of the open spread's bar (Spec rd-prod-w2 §10 P15b, UI ref `layouts-shuffle` "01"): the kit's
 * `LayoutPicker` of the sheet's layouts that suit the spread's photos (`rowLayouts`), the present one always in it
 * and pressed; a tile takes its layout, Shuffle the next that suits (`nextShuffle`). None (Shuffle off) with no photo
 * or a single tile. While a spread is open ⇧[ ⇧] step its layouts
 * (`installLayoutCycleKeys`, which acts on the active spread); `onStep` hears each step (Design's status line).
 */
export function useLayoutsBar(
  spreadId: string | null,
  onStep?: (spreadId: string) => void,
): LayoutsBar | null {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const saved = useSyncExternalStore(
    subscribeSavedTemplates,
    getSavedTemplates,
    getSavedTemplates,
  )

  useEffect(() => {
    if (spreadId === null) return
    setActiveSpreadId(spreadId)
    // M315: each ⇧] / ⇧[ is one undo step of its own, as a tile press is
    const off = installLayoutCycleKeys('each', onStep)
    return () => {
      off()
      setActiveSpreadId(null)
    }
  }, [spreadId, onStep])

  const index = book.spreads.findIndex((s) => s.id === spreadId)
  const spread = book.spreads[index]
  if (spread === undefined) return null
  const photos = photosOf(book, placedIn(spread.frames))
  const { suits, shown } = rowLayouts(book, index, spread, photos, saved)
  const custom = customOf(book, spread.id, saved)

  const { id } = spread
  // the own arrangement is pressed in place of the layout it left (rd-book-1 2.2); a built-in by the sheet's tile
  const present = custom === null ? shown(spread.templateId ?? '') : CUSTOM_ID
  const page = getSpreadPageCount(index, book.spreads.length) === 1
  const first = suits.slice(0, ROW)
  // M302: the layout in use is always in the row, pressed. One of the sheet's ten not among the first that suit (⇧]
  // steps by frames, not photos) leads, as the kit's `rowFor`; so does a template the spread is tied to (one the
  // engine merged away near a built-in, or one ⇧] stepped to), by its name (rd-book-1 2.5); one of another shape
  // reads Custom (`customOf`)
  const kept = first.some((layout) => layoutId(layout) === present)
    ? undefined
    : (saved.find((t) => t.id === present) ??
      LAYOUT_PICKER.find((l) => l === present))
  const lead =
    custom ?? (kept === undefined ? null : thumbOf(book, index, kept))
  // the kit's Custom tile alone with Shuffle off needs a row without Shuffle from SpreadHost (another lane): none
  if (suits.length === 0 || (lead === null && suits.length < 2)) return null
  const tiles =
    lead === null
      ? first.map((layout) => tile(thumbOf(book, index, layout), page))
      : [
          tile(lead, page, custom !== null),
          ...suits
            .filter((layout) => layoutId(layout) !== present)
            .slice(0, ROW - 1)
            .map((layout) => tile(thumbOf(book, index, layout), page)),
        ]
  return {
    row: (
      <LayoutPicker
        aria-label={page ? 'Layouts for this page' : 'Layouts for this spread'}
        // held by the book: a layout not in the row (or none) presses no tile
        selectedKey={present}
        onSelectionChange={(key) => {
          // a press on the own arrangement keeps it
          if (key !== CUSTOM_ID) takeLayout(id, String(key))
        }}
      >
        {tiles}
      </LayoutPicker>
    ),
    shuffle: () => {
      // never null: the row holds two layouts at least; from Custom the first that suits
      const next = nextShuffle(present, suits) ?? 'one-per-page'
      takeLayout(id, layoutId(next))
    },
  }
}
