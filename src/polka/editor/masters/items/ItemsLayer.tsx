import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { editorKeysOff } from '../../../../editor/editorKeysGate'
import {
  getFrameSelection,
  subscribeFrameSelection,
} from '../../../../editor/frameSelection'
import {
  FloatingPopover,
  Menu,
  MenuItem,
  MenuRule,
  StatusLine,
} from '../../../kit'
import {
  MasterItem,
  MasterItemContext,
  type MasterItemData,
  type MasterItemLive,
} from '../../../kitDesign'
import { carriedBy, placesOf, round } from '../../design/move/useMove'
import { choose, currentPicks, pickedOn } from '../../design/select/usePress'
import { startTyping } from '../../design/text/useTextTool'
import { useView } from '../../state/view'
import { useShownChange } from './changes'
import {
  itemAt,
  keyAction,
  spreadItems,
  type ItemBox,
  type SpreadItems,
} from './itemsModel'
import {
  actOnItem,
  closeItemMenu,
  ITEM_MENU_W,
  itemRows,
  openItemMenu,
  overrideItem,
  sayWhence,
  unsay,
  useItemMenu,
  useSaid,
  type ItemCommand,
  type ItemMenuKind,
} from './useItemMenu'
import './items.css'

/** How long a sentence stands on the status line (the row's, `RowHost`). */
const SAID_MS = 2500
/** A press becomes a drag past this many px (wave 3's `DRAG_START_PX`). */
const DRAG_PX = 3

const NONE: ReadonlySet<string> = new Set()

/** The kit's item for a box: its place is the layer's (`useBoxes`), its words the engine's paint. */
function dataOf(box: ItemBox, items: SpreadItems): MasterItemData {
  return {
    id: box.id,
    kind: box.thing === 'number' ? 'number' : 'head',
    x: box.rect.x / items.widthMm,
    y: box.rect.y / items.heightMm,
    side: box.side,
    text: '',
    tag: items.letter,
  }
}

/** Each item's box at the engine's: fractions of the spread, set on the kit's element (its style holds only its
 *  place, which the layer sets too). */
function useBoxes(
  layer: RefObject<HTMLDivElement | null>,
  items: SpreadItems | null,
): void {
  useLayoutEffect(() => {
    const host = layer.current
    if (host === null || items === null) return
    for (const box of items.items) {
      const node = host.querySelector<HTMLElement>(
        `:scope > [data-item="${CSS.escape(box.id)}"]`,
      )
      if (node === null) continue
      node.style.width = `${String((box.rect.width / items.widthMm) * 100)}%`
      node.style.height = `${String((box.rect.height / items.heightMm) * 100)}%`
      node.style.rotate = box.rotation === 0 ? '' : `${String(box.rotation)}deg`
    }
  })
}

/** A held press on a copy: past 3 px it moves under one coalesce key (one step), wave 3's move reads own frames
 *  only. */
let drags = 0
function dragCopy(
  spreadId: string,
  id: string,
  pxPerMm: number,
  x0: number,
  y0: number,
): void {
  drags += 1
  const key = `master-item-move:${String(drags)}`
  const pressed = placesOf(spreadId, [id])
  let dragged = false
  const move = (e: PointerEvent) => {
    const sx = e.clientX - x0
    const sy = e.clientY - y0
    if (!dragged && Math.hypot(sx, sy) < DRAG_PX) return
    dragged = true
    const want = {
      x: Math.round((sx / pxPerMm) * 100) / 100,
      y: Math.round((sy / pxPerMm) * 100) / 100,
    }
    // the book's place, not a remembered one: an Undo while held has put the copy back (read-261227-1)
    const applied = carriedBy(spreadId, pressed)
    if (applied === null) return
    const dx = round(want.x - applied.x)
    const dy = round(want.y - applied.y)
    if (dx === 0 && dy === 0) return
    dispatchBookOp(
      { type: 'moveFrames', spreadId, frameIds: [id], dx, dy },
      key,
    )
  }
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
}

/** The table's tool is Select and the hand does not pan (the kit's `selecting`). */
const selecting = (el: Element) =>
  !el.closest('.pk-design-table[data-tool], .pk-table-view[data-hand]')

/**
 * The table's press before Design's (capture): Ctrl / ⌘ Shift overrides the item under the pointer at once (copies
 * first, then the master's items, through own frames) and, held past 3 px, moves the copy; a plain press on a copy
 * picks it and moves it.
 */
function useCopyPress(
  layer: RefObject<HTMLDivElement | null>,
  spreadId: string,
  items: SpreadItems | null,
): void {
  useEffect(() => {
    const host = layer.current
    const table = host?.closest('.pk-design-table')
    if (!host || !table || items === null) return
    const down = (e: Event) => {
      if (!(e instanceof PointerEvent) || e.button !== 0) return
      if (!(e.target instanceof Element) || !selecting(e.target)) return
      const r = host.getBoundingClientRect()
      const pxPerMm = r.width / items.widthMm
      const forced = (e.ctrlKey || e.metaKey) && e.shiftKey
      const point = {
        x: (e.clientX - r.left) / pxPerMm,
        y: (e.clientY - r.top) / pxPerMm,
      }
      const pressed = e.target.closest('.pk-master-item[data-own]')
      const hit = forced
        ? itemAt(items.items, point)
        : items.items.find(
            (i) => i.own && i.id === pressed?.getAttribute('data-item'),
          )
      if (hit === undefined || hit === null) return
      e.stopPropagation()
      e.preventDefault()
      const id = hit.own ? hit.id : overrideItem(spreadId, hit)
      if (id === undefined) return
      if (hit.own) choose(spreadId, [id])
      dragCopy(spreadId, id, pxPerMm, e.clientX, e.clientY)
    }
    table.addEventListener('pointerdown', down, true)
    return () => {
      table.removeEventListener('pointerdown', down, true)
    }
  }, [layer, spreadId, items])
}

/** Inside a field (or typing), keys are the field's. */
const inField = (t: EventTarget | null) =>
  t instanceof Element && t.closest('input, textarea, [contenteditable]')

/**
 * Keys over the items (capture, before the editor's keymap): Del on picked copies says nothing and deletes nothing;
 * Shift F10 and the menu key open the picked copy's menu, else the menu of the master's item under the pointer.
 */
function useItemKeys(
  layer: RefObject<HTMLDivElement | null>,
  spreadId: string,
  items: SpreadItems | null,
  under: RefObject<string | null>,
): void {
  useEffect(() => {
    if (items === null) return
    const copies = new Set(items.items.filter((i) => i.own).map((i) => i.id))
    const key = (e: KeyboardEvent) => {
      if (inField(e.target) || editorKeysOff()) return
      const act = keyAction(e, currentPicks(spreadId), copies, under.current)
      if (act === null) return
      const item = items.items.find((i) => i.id === act)
      const node =
        act === true
          ? null
          : layer.current?.querySelector(
              `:scope > [data-item="${CSS.escape(act)}"]`,
            )
      if (act !== true && (item === undefined || !node)) return
      e.stopImmediatePropagation()
      e.preventDefault()
      if (item === undefined || !node) return
      const r = node.getBoundingClientRect()
      openItemMenu(spreadId, item, r.left + r.width / 2, r.top + r.height / 2)
    }
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('keydown', key, true)
    }
  }, [layer, spreadId, items, under])
}

/** Where an item's menu opens (client px), whose it is, its name and what its rows do. */
export interface ItemMenuAtProps {
  at: { x: number; y: number }
  kind: ItemMenuKind
  label: string
  onAction: (command: ItemCommand) => void
  onClose: () => void
}

/** The item's menu (the kit's `ItemMenu`, its rows and look: `Menu` at the pointer, 214 wide); a master's guide's
 *  too (P33c). */
export function ItemMenuAt({
  at,
  kind,
  label,
  onAction,
  onClose,
}: ItemMenuAtProps) {
  const point = useRef<HTMLDivElement>(null)
  return (
    <>
      {createPortal(
        <div
          ref={point}
          className="po-item-menu-at"
          aria-hidden
          style={{ left: at.x, top: at.y }}
        />,
        document.body,
      )}
      <FloatingPopover
        className="pk-menu-pop"
        triggerRef={point}
        isOpen
        onOpenChange={(isOpen) => {
          if (!isOpen) onClose()
        }}
        placement="bottom start"
        offset={0}
      >
        <Menu
          standing
          width={ITEM_MENU_W}
          aria-label={label}
          autoFocus="first"
          data-item-menu={kind}
          onAction={(key) => {
            onAction(key as ItemCommand)
          }}
          onClose={onClose}
        >
          {itemRows(kind).flatMap((r) => [
            ...(r.rule ? [<MenuRule key={`${r.id}-rule`} />] : []),
            <MenuItem
              key={r.id}
              id={r.id}
              {...(r.keys ? { keys: r.keys } : {})}
            >
              {r.label}
            </MenuItem>,
          ])}
        </Menu>
      </FloatingPopover>
    </>
  )
}

/** The status line's sentence over the table (the kit's `StatusLine`, the table's place), 2500 ms. */
function SaidLine({ table }: { table: Element | null }) {
  const said = useSaid()
  useEffect(() => {
    if (said === null) return
    const t = setTimeout(unsay, SAID_MS)
    return () => {
      clearTimeout(t)
    }
  }, [said])
  useEffect(() => unsay, [])
  if (said === null || table === null) return null
  return createPortal(
    <StatusLine key={said.id} className="pk-table-status">
      {said.lead}
      <b>{said.bold}</b>
      {said.tail}
    </StatusLine>,
    table,
  )
}

/**
 * A master's items on the spread in Design (Spec rd-prod-w4 §8 P33a), in `Layers`' `masters` slot: the kit's
 * `MasterItem` without its words at each box the engine paints (R8): the dashed line and the master's letter at rest,
 * the 1 px ink line under the pointer with Select; a click picks nothing and says where it comes from; a right click
 * or Shift F10 opens its menu. A changed item is the spread's copy: picked by a press, moved, its tag spelled out.
 */
export function ItemsLayer() {
  const { spreadId: viewSpread, pickedFrame } = useView()
  const spreadId = viewSpread ?? ''
  const book = useSyncExternalStore(
    subscribeBookStore,
    () => getBookStoreSnapshot().book,
  )
  const selection = useSyncExternalStore(
    subscribeFrameSelection,
    getFrameSelection,
  )
  const items = useMemo(() => spreadItems(book, spreadId), [book, spreadId])
  const layer = useRef<HTMLDivElement>(null)
  const under = useRef<string | null>(null)
  const open = useItemMenu()
  // the status line's host is the table: known once the layer is in it
  const [table, setTable] = useState<Element | null>(null)
  const attach = useCallback((node: HTMLDivElement | null) => {
    layer.current = node
    setTable(node?.closest('.pk-table') ?? null)
  }, [])
  useBoxes(layer, items)
  useCopyPress(layer, spreadId, items)
  useItemKeys(layer, spreadId, items, under)
  const picks = pickedOn(spreadId, pickedFrame, selection)
  const row = useShownChange(spreadId)
  const live = useMemo<MasterItemLive | null>(() => {
    if (items === null) return null
    const byId = new Map(items.items.map((i) => [i.id, i]))
    const own = new Set(items.items.filter((i) => i.own).map((i) => i.id))
    return {
      hidden: NONE,
      own,
      // the section's row under the pointer or in focus: its item (the copy, for a changed one) shows its line
      lined: items.items.find((i) => i.parentItemId === row)?.id ?? null,
      master: items.letter,
      selected: picks.length === 1 ? (picks[0] ?? null) : null,
      tagOf: () => items.letter,
      onSay: () => {
        sayWhence(spreadId)
      },
      onMenu: (item, x, y) => {
        const box = byId.get(item.id)
        if (box) openItemMenu(spreadId, box, x, y)
      },
      // the table's press took Ctrl / ⌘ Shift already (`useCopyPress`): its click is the same gesture
      onOverride: () => undefined,
      onSelect: (item) => {
        choose(spreadId, [item.id])
      },
      onEdit: (item) => {
        startTyping(spreadId, item.id, Number.MAX_SAFE_INTEGER)
      },
    }
  }, [items, picks, row, spreadId])
  if (items === null || live === null) return null
  return (
    <MasterItemContext.Provider value={live}>
      <div
        ref={attach}
        className="po-master-items"
        onPointerOver={(e) => {
          const node = (e.target as Element).closest('.pk-master-item')
          under.current = node?.getAttribute('data-item') ?? null
        }}
        onPointerLeave={() => {
          under.current = null
        }}
      >
        {items.items.map((box) => (
          <MasterItem key={box.id} item={dataOf(box, items)} words={false} />
        ))}
      </div>
      {open?.spreadId === spreadId ? (
        <ItemMenuAt
          at={open}
          kind={open.kind}
          label={open.kind === 'changed' ? 'Changed item' : 'Master item'}
          onAction={(command) => {
            actOnItem(open, command)
          }}
          onClose={closeItemMenu}
        />
      ) : null}
      <SaidLine table={table} />
    </MasterItemContext.Provider>
  )
}
