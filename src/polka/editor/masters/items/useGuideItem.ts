import { useEffect, useSyncExternalStore } from 'react'
import {
  pageLabel,
  parentLetter,
  spreadParent,
  viewGuides,
  type Book,
} from '../../../../core'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  undoBook,
} from '../../../../editor/bookStore'
import { setEditorStatus } from '../../../../editor/editorStatus'
import { createFlagStore } from '../../../../editor/flagStore'
import { pressedGuide } from '../../../kitDesign'
import { guideHiddenSentence, guideOwnSentence } from '../../../kitMasters'
import { grabGuide } from '../../design/guides/useGuides'
import { say } from '../../state/toasts'
import { sayLine, type ItemCommand } from './useItemMenu'

/** A master's guide as the spread shows it (Spec rd-prod-w4 §8 P33c): the guide's id, its master's letter and the
 *  spread's pages. */
export interface MasterGuide {
  spreadId: string
  guideId: string
  letter: string
  pages: string
}

/** The master's guide `guideId` on spread `spreadId` as the engine shows it there (not hidden, not copied); null
 *  for any other guide (the spread's own, a copy, the book's) or when the spread takes no master. */
export function masterGuide(
  book: Book,
  spreadId: string,
  guideId: string,
): MasterGuide | null {
  const index = book.spreads.findIndex((s) => s.id === spreadId)
  const spread = book.spreads[index]
  const shown =
    spread !== undefined &&
    viewGuides(book, index).some(
      ({ guide, layer }) => layer === 'parent' && guide.id === guideId,
    )
  const parent = shown ? spreadParent(book, spread) : undefined
  return parent !== undefined
    ? {
        spreadId,
        guideId,
        letter: parentLetter(book, parent),
        pages: pageLabel(index, book.spreads.length),
      }
    : null
}

/** The guide menu open now: the guide and the point it opens at (client px). */
export interface GuideMenu {
  guide: MasterGuide
  x: number
  y: number
}

const menu = createFlagStore<GuideMenu | null>(null)

export function useGuideMenu(): GuideMenu | null {
  return useSyncExternalStore(menu.subscribe, menu.get, menu.get)
}

export function closeGuideMenu(): void {
  menu.reset()
}

/** Override: the spread copies the master's guide where it stands (`overrideParentGuide`, one step). Returns the
 *  copy's id; undefined when nothing was copied. */
export function overrideGuide(guide: MasterGuide): string | undefined {
  const { spreadId, guideId } = guide
  dispatchBookOp({
    type: 'overrideParentGuide',
    spreadId,
    parentGuideId: guideId,
  })
  const copies =
    getBookStoreSnapshot().book.spreads.find((s) => s.id === spreadId)
      ?.parentOverrides?.guides ?? []
  return copies.find((g) => g.overridesId === guideId)?.id
}

/** Hide: the master's guide leaves the spread (one step); the toast says so with `Undo`. */
export function hideGuide(guide: MasterGuide): void {
  dispatchBookOp({
    type: 'hideParentItem',
    spreadId: guide.spreadId,
    parentItemId: guide.guideId,
  })
  say({
    key: 'master-guide-hidden',
    text: guideHiddenSentence(guide.pages),
    undo: undoBook,
  })
}

/** A row of the guide menu (the kit's `ItemMenu` `master`: Override, Hide), then the menu closes. Override's
 *  status line says the guide is the spread's own (the kit's `guideOwnSentence`) in place of a standing note
 *  (`Guide locked`): one sentence at a time. */
export function actOnGuide(open: GuideMenu, command: ItemCommand): void {
  closeGuideMenu()
  if (command === 'hide') hideGuide(open.guide)
  else if (command === 'override' && overrideGuide(open.guide) !== undefined) {
    setEditorStatus('')
    sayLine(guideOwnSentence(open.guide.letter))
  }
}

/** The master's guide whose strip `e` is on, with the Select tool and no hand panning (the kit's `selecting`). */
function guideOf(e: Event, spreadId: string): MasterGuide | null {
  const el = e.target
  if (
    !(el instanceof Element) ||
    el.closest('.pk-design-table[data-tool], .pk-table-view[data-hand]')
  ) {
    return null
  }
  const what = pressedGuide(el)
  return what !== null && 'guide' in what
    ? masterGuide(getBookStoreSnapshot().book, spreadId, what.guide)
    : null
}

/** A right click on a master's guide opens its menu at the pointer; true when it was one. */
export function menuPress(e: MouseEvent, spreadId: string): boolean {
  const guide = guideOf(e, spreadId)
  if (guide === null) return false
  e.preventDefault()
  e.stopImmediatePropagation()
  menu.set({ guide, x: e.clientX, y: e.clientY })
  return true
}

/** Ctrl / ⌘ Shift press on a master's guide: overridden at once, and the copy is in hand as the spread's own guide
 *  (wave 3's drag: past 3 px it moves, Esc gives it back, its ruler hides the master's). True when it was one. */
export function forcedPress(e: PointerEvent, spreadId: string): boolean {
  if (e.button !== 0 || !(e.ctrlKey || e.metaKey) || !e.shiftKey) return false
  const guide = guideOf(e, spreadId)
  const over = (e.target as Element).closest('.pk-design-over')
  if (guide === null || over === null) return false
  e.preventDefault()
  e.stopImmediatePropagation()
  // no copy made (the engine refused it): the master's guide is in hand, so it stays locked
  grabGuide({
    what: { guide: overrideGuide(guide) ?? guide.guideId },
    x: e.clientX,
    y: e.clientY,
    spreadId,
    box: over.getBoundingClientRect(),
    table: over.closest('.pk-table'),
  })
  return true
}

/** The table's presses on a master's guide (capture, before the kit's table and the items' press): a right click
 *  opens its menu, Ctrl / ⌘ Shift overrides and moves it. The table is Design's one (as its frame menu finds it). */
export function useGuideItem(spreadId: string): void {
  useEffect(() => {
    const table = document.querySelector('.pk-design-table')
    if (table === null) return undefined
    const right = (e: Event) => {
      if (e instanceof MouseEvent) menuPress(e, spreadId)
    }
    const down = (e: Event) => {
      if (e instanceof PointerEvent) forcedPress(e, spreadId)
    }
    table.addEventListener('contextmenu', right, true)
    table.addEventListener('pointerdown', down, true)
    return () => {
      table.removeEventListener('contextmenu', right, true)
      table.removeEventListener('pointerdown', down, true)
      closeGuideMenu()
    }
  }, [spreadId])
}
