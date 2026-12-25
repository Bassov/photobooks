import { useEffect, useState } from 'react'
import { getBookStoreSnapshot } from '../../../../editor/bookStore'
import { getEditorTool } from '../../../../editor/editorToolStore'
import { frameClipboardMirror } from '../../../../editor/frameClipboard'
import { editorKeysOff } from '../../../../editor/editorKeysGate'
import { isTypingTarget } from '../../../../editor/isTypingTarget'
import { FrameMenu, pressedFrame, type FrameMenuAt } from '../../../kitDesign'
import { choose, currentPicks } from '../select/usePress'
import { getCrop } from '../state/crop'
import { getHeld } from '../state/held'
import { getTyping } from '../state/typing'
import { runCommand } from './commands'
import { menuOf, type MenuOf } from './menuState'

/** The kit's `DesignTable` the menu opens on. */
const TABLE = '.pk-design-table'

/** Whether a key reached the table (not a field, not the panel). */
function onTable(e: KeyboardEvent): boolean {
  const target = e.target
  if (isTypingTarget(target, e)) return false
  if (target === document.body) return true
  return target instanceof Element && target.closest(TABLE) !== null
}

/** `Shift F10` or the menu key, no other modifier. */
function opensMenu(e: KeyboardEvent): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return false
  return e.shiftKey ? e.key === 'F10' : e.key === 'ContextMenu'
}

/** Nothing else has the frames: no gesture held, no text typed in, no crop open. */
function free(): boolean {
  return getHeld().kind === 'none' && getTyping() === null && getCrop() === null
}

/** The picked frames' lower left corner on the screen, whole px (the kit's `useMenu` "corner"); null when none of
 *  them is drawn. */
function cornerOf(ids: readonly string[]): FrameMenuAt | null {
  const boxes = ids.flatMap((id) => {
    const el = document.querySelector(
      `.pk-design-frame[data-frame="${CSS.escape(id)}"]`,
    )
    return el === null ? [] : [el.getBoundingClientRect()]
  })
  if (boxes.length === 0) return null
  return {
    x: Math.round(Math.min(...boxes.map((b) => b.left))),
    y: Math.round(Math.max(...boxes.map((b) => b.bottom))),
  }
}

/** The open menu: where it stands and what it is for, read as it opens (it is modal: nothing changes under it). */
interface Open extends MenuOf {
  at: FrameMenuAt
}

/** The menu of the frames picked on the spread now, at `at`; null when there is none to show. */
function openAt(spreadId: string, at: FrameMenuAt | null): Open | null {
  const spread = getBookStoreSnapshot().book.spreads.find(
    (s) => s.id === spreadId,
  )
  if (at === null || spread === undefined) return null
  const menu = menuOf(
    spread,
    currentPicks(spreadId),
    frameClipboardMirror() !== null,
  )
  return menu === null ? null : { ...menu, at }
}

/** The ways the menu opens: a right click on a frame with the Select tool (picked first when it is not), `Shift F10`
 *  or the menu key with frames picked. */
function useOpening(spreadId: string, open: (next: Open | null) => void) {
  useEffect(() => {
    const table = document.querySelector(TABLE)
    if (table === null) return undefined
    const menu = (e: Event) => {
      const { clientX, clientY } = e as MouseEvent
      const id = pressedFrame(e.target ?? window)
      if (id === undefined) return
      e.preventDefault()
      if (id === null || getEditorTool() !== 'select' || !free()) return
      if (!currentPicks(spreadId).includes(id)) choose(spreadId, [id])
      open(openAt(spreadId, { x: clientX, y: clientY }))
    }
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !opensMenu(e) || !onTable(e)) return
      if (editorKeysOff()) return
      const picks = currentPicks(spreadId)
      if (picks.length === 0 || !free()) return
      e.preventDefault()
      open(openAt(spreadId, cornerOf(picks)))
    }
    table.addEventListener('contextmenu', menu)
    window.addEventListener('keydown', key)
    return () => {
      table.removeEventListener('contextmenu', menu)
      window.removeEventListener('keydown', key)
    }
  }, [spreadId, open])
}

/**
 * Design's frame menu (Spec rd-prod-w3 §9 P26): the kit's `FrameMenu` for the picked frames of `spreadId`, one menu
 * for one frame and several, at the pointer or at the frames' corner, kept 8 px inside the window (the kit's
 * popover). A row acts as its key does; a row, Esc or a press outside closes it and the frames stay picked.
 */
export function MenuHost({ spreadId }: { spreadId: string }) {
  const [open, setOpen] = useState<Open | null>(null)
  useOpening(spreadId, setOpen)
  if (open === null) return null
  const close = () => {
    setOpen(null)
    // after React Aria gives the focus back to the point it floated from, which takes none
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(TABLE)?.focus({ preventScroll: true })
    })
  }
  return (
    <FrameMenu
      kind={open.kind}
      at={open.at}
      onAction={(command) => {
        runCommand(spreadId, command)
      }}
      onClose={close}
      {...open.state}
    />
  )
}
