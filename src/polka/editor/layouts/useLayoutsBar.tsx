import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import {
  getSpreadPageCount,
  layoutId,
  layoutsThatSuit,
  nextShuffle,
  photoAspectClass,
  type AspectClass,
  type Book,
  type Frame,
  type Layout,
} from '../../../core'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
  undoBook,
} from '../../../editor/bookStore'
import { leftInFilmstripStatus } from '../../../editor/editorStatus'
import { installLayoutCycleKeys } from '../../../editor/installLayoutCycleKeys'
import { applyLayout } from '../../../editor/layoutCatalog'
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

/** The row's layouts: the first that fit the bar; a present layout further down takes the last place. */
function rowOf(suits: readonly Layout[], present: number): Layout[] {
  const first = suits.slice(0, ROW)
  return present < ROW
    ? first
    : [...first.slice(0, ROW - 1), ...suits.slice(present, present + 1)]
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
 * `LayoutPicker` of the layouts that suit the spread's photos (`layoutsThatSuit`), the present one pressed; a tile
 * takes its layout, Shuffle the next that suits (`nextShuffle`). None (Shuffle off) with no photo or one layout
 * (with no photo `layoutsThatSuit` gives the best one alone). While a spread is open ⇧[ ⇧] step its layouts
 * (`installLayoutCycleKeys`, which acts on the active spread).
 */
export function useLayoutsBar(spreadId: string | null): LayoutsBar | null {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const saved = useSyncExternalStore(
    subscribeSavedTemplates,
    getSavedTemplates,
    getSavedTemplates,
  )

  useEffect(() => {
    if (spreadId === null) return
    setActiveSpreadId(spreadId)
    const off = installLayoutCycleKeys()
    return () => {
      off()
      setActiveSpreadId(null)
    }
  }, [spreadId])

  const index = book.spreads.findIndex((s) => s.id === spreadId)
  const spread = book.spreads[index]
  if (spread === undefined) return null
  const photos = photosOf(book, placedIn(spread.frames))
  const suits = layoutsThatSuit(book, index, photos, saved)
  // the kit's Custom tile alone with Shuffle off needs a row without Shuffle from SpreadHost (another lane): none
  if (suits.length < 2) return null
  const custom = customOf(book, spread.id, saved)

  const { id } = spread
  // the own arrangement is pressed in place of the layout it left (rd-book-1 2.2)
  const present = custom === null ? (spread.templateId ?? '') : CUSTOM_ID
  const page = getSpreadPageCount(index, book.spreads.length) === 1
  const at = suits.findIndex((layout) => layoutId(layout) === present)
  // a template the spread is tied to that the engine merged away (near a built-in): first, by its name (rd-book-1
  // 2.5); one of another shape reads Custom (`customOf`)
  const tie = at < 0 ? saved.find((t) => t.id === present) : undefined
  const lead = custom ?? (tie === undefined ? null : thumbOf(book, index, tie))
  const tiles =
    lead === null
      ? rowOf(suits, at).map((layout) =>
          tile(thumbOf(book, index, layout), page),
        )
      : [
          tile(lead, page, custom !== null),
          ...suits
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
