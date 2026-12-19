import { useSyncExternalStore } from 'react'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  undoBook,
} from '../../../../editor/bookStore'
import { createFlagStore } from '../../../../editor/flagStore'
import {
  clickSentence,
  hiddenSentence,
  ownSentence,
  type Bold,
} from '../../../kitMasters'
import { choose, currentPicks } from '../../design/select/usePress'
import { startTyping } from '../../design/text/useTextTool'
import { say } from '../../state/toasts'
import { spreadItems, type ItemBox } from './itemsModel'

/** A row of an item's menu (the kit's `ItemMenuCommand`). */
export type ItemCommand = 'override' | 'hide' | 'edit' | 'reset'

/** Whose menu: a master's item as it comes, or one changed on this spread (the kit's `ItemMenuKind`). */
export type ItemMenuKind = 'master' | 'changed'

/** An item's menu row (the kit's `ItemMenu` rows and words: `ItemMenu` is held back from the Masters door). */
export interface ItemRow {
  id: ItemCommand
  label: string
  keys?: string
  /** A rule above the row. */
  rule?: true
}

/** The kit's `ItemMenu` rows: two for a master's item, three for a changed one (no clipboard, order or Delete). */
export function itemRows(kind: ItemMenuKind): readonly ItemRow[] {
  return kind === 'master'
    ? [
        { id: 'override', label: 'Override on this spread' },
        { id: 'hide', label: 'Hide on this spread' },
      ]
    : [
        { id: 'edit', label: 'Edit text', keys: 'Enter' },
        { id: 'reset', label: 'Reset to master', rule: true },
        { id: 'hide', label: 'Hide on this spread' },
      ]
}

/** The kit's `ITEM_MENU_W`: the frame menu's width. */
export const ITEM_MENU_W = 214

/** The menu open now: its spread, item, kind and the point it opens at (client px). */
export interface OpenMenu {
  spreadId: string
  item: ItemBox
  kind: ItemMenuKind
  x: number
  y: number
}

const menu = createFlagStore<OpenMenu | null>(null)

/** A sentence on the table's status line, a new `id` each time it is said. */
export interface Said extends Bold {
  id: number
}

const said = createFlagStore<Said | null>(null)
let sayings = 0

/** The status line says `line` (it stands `SAID_MS`, `ItemsLayer`'s); a master's guide's Override too (P33c). */
export function sayLine(line: Bold): void {
  sayings += 1
  said.set({ ...line, id: sayings })
}

/** The sentence standing goes. */
export function unsay(): void {
  said.reset()
}

export function useSaid(): Said | null {
  return useSyncExternalStore(said.subscribe, said.get, said.get)
}

export function useItemMenu(): OpenMenu | null {
  return useSyncExternalStore(menu.subscribe, menu.get, menu.get)
}

/** The item's menu opens at (x, y) client px; a changed item is picked first. */
export function openItemMenu(
  spreadId: string,
  item: ItemBox,
  x: number,
  y: number,
): void {
  if (item.own) choose(spreadId, [item.id])
  menu.set({ spreadId, item, kind: item.own ? 'changed' : 'master', x, y })
}

export function closeItemMenu(): void {
  menu.reset()
}

/** A click on a master's item says where it comes from and picks nothing. */
export function sayWhence(spreadId: string): void {
  const items = spreadItems(getBookStoreSnapshot().book, spreadId)
  if (items !== null) sayLine(clickSentence(items.letter))
}

/** The spread's copy of the master's item `parentItemId`, if it has one. */
function copyOf(spreadId: string, parentItemId: string): string | undefined {
  const spread = getBookStoreSnapshot().book.spreads.find(
    (s) => s.id === spreadId,
  )
  return spread?.parentOverrides?.frames?.find(
    (c) => c.overridesId === parentItemId,
  )?.id
}

/**
 * Override (Spec rd-prod-w4 §8 P33a): the spread copies the master's item (`overrideParentFrame`, one step), the
 * copy is picked and the status line says it is the spread's own. Returns the copy's id; undefined when nothing was
 * copied.
 */
export function overrideItem(
  spreadId: string,
  item: ItemBox,
): string | undefined {
  const items = spreadItems(getBookStoreSnapshot().book, spreadId)
  dispatchBookOp({
    type: 'overrideParentFrame',
    spreadId,
    parentFrameId: item.parentItemId,
  })
  const id = copyOf(spreadId, item.parentItemId)
  if (id === undefined || items === null) return undefined
  choose(spreadId, [id])
  sayLine(ownSentence({ kind: item.thing }, items.letter))
  return id
}

/** Hide: the item (or its copy) leaves the spread, one step; the toast says so with `Undo`. */
function hideItem(spreadId: string, item: ItemBox): void {
  const items = spreadItems(getBookStoreSnapshot().book, spreadId)
  if (items === null) return
  if (currentPicks(spreadId).includes(item.id)) choose(spreadId, [])
  dispatchBookOp({
    type: 'hideParentItem',
    spreadId,
    parentItemId: item.parentItemId,
  })
  say({
    key: 'master-item-hidden',
    text: hiddenSentence({ kind: item.thing }, items.pages),
    undo: undoBook,
  })
}

/** Reset to master: the copy goes and the master's item comes back, one step. */
function resetItem(spreadId: string, item: ItemBox): void {
  if (currentPicks(spreadId).includes(item.id)) choose(spreadId, [])
  dispatchBookOp({
    type: 'resetParentItem',
    spreadId,
    parentItemId: item.parentItemId,
  })
}

/** The changed item `copyId` on the spread (a copy of its master's item), if it is one. */
export function changedItem(
  spreadId: string,
  copyId: string,
): ItemBox | undefined {
  const items = spreadItems(getBookStoreSnapshot().book, spreadId)
  return items?.items.find((i) => i.own && i.id === copyId)
}

/** The changed item's panel's two ways back (the kit's `ChangedPanel` links): `Reset to master`, `Hide on this
 *  spread`, each as its menu row does it. */
export function backToMaster(
  spreadId: string,
  item: ItemBox,
  command: 'reset' | 'hide',
): void {
  if (command === 'reset') resetItem(spreadId, item)
  else hideItem(spreadId, item)
}

/** A row of the item's menu, then the menu closes. */
export function actOnItem(open: OpenMenu, command: ItemCommand): void {
  closeItemMenu()
  const { spreadId, item } = open
  if (command === 'override') overrideItem(spreadId, item)
  else if (command === 'hide') hideItem(spreadId, item)
  else if (command === 'reset') resetItem(spreadId, item)
  // typing in the copy: wave 3's typing takes it once it reads a spread's copies
  else startTyping(spreadId, item.id, Number.MAX_SAFE_INTEGER)
}
