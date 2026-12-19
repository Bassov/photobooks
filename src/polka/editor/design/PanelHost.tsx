import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../editor/bookStore'
import { EDITOR_SHORTCUT, registerKeymap } from '../../../editor/editorKeymap'
import { createFlagStore } from '../../../editor/flagStore'
import {
  getFrameSelection,
  subscribeFrameSelection,
} from '../../../editor/frameSelection'
import { Icon, NumRange } from '../../kit'
import { ChangedPanel } from '../masters/items/ChangedPanel'
import { subscribeMode } from '../state/mode'
import { useView } from '../state/view'
import './PanelHost.css'
import { panelOf, type Panel, type PanelHeader } from './panelModel'
import { Caption } from './panel/slots/Caption'
import { Frame } from './panel/slots/Frame'
import { Photo } from './panel/slots/Photo'
import { Several } from './panel/slots/Several'
import { Spread } from './panel/slots/Spread'
import { Text } from './panel/slots/Text'
import { getTyping } from './state/typing'

/** Whether the panel shows: `I` flips it; held for the session (in memory, never saved). */
const shown = createFlagStore(true)

function flip(): boolean {
  // a text frame takes the keys while it is typed in
  if (getTyping() !== null) return false
  shown.set(!shown.get())
  return true
}

export interface PanelHostProps {
  /** The spread (or, wave 4, the master) on the table. */
  spreadId: string
  /** What the panel shows with nothing picked, in place of the Spread panel (wave 4's master). */
  panelRest?: ReactNode
  /** A panel's header words, in place of the kit's (wave 4). */
  headerOf?: ((panel: Panel) => PanelHeader) | undefined
}

/** The kit's `Inspector` with its `InspectorHeader` (kit `design/Inspector/Inspector.tsx`, closed to this tree
 *  until its door line opens): the header stays, the sections scroll under it. */
function Inspector({
  header,
  children,
}: {
  header: PanelHeader
  children?: ReactNode
}) {
  return (
    <div className="pk-insp">
      <div className="pk-insp-h">
        <Icon name={header.icon} className="pk-insp-i" />
        <div>
          <h2 className="pk-insp-title">{header.title}</h2>
          <span className="pk-insp-sub">
            <NumRange>{header.sub}</NumRange>
          </span>
        </div>
      </div>
      <div className="pk-insp-body">{children}</div>
    </div>
  )
}

function body(panel: Panel, rest: ReactNode): ReactNode {
  switch (panel.kind) {
    case 'frame':
      return (
        <>
          <Photo />
          <Frame />
          <Caption />
        </>
      )
    case 'several':
      return <Several />
    case 'text':
      // the kit's text frame panel: the Text section, then Frame as a photo frame's
      return (
        <>
          <Text />
          <Frame />
        </>
      )
    case 'changed':
      // a master's item changed on this spread: its Text section with the two ways back, X Y W H Angle Lock
      return <ChangedPanel />
    case 'spread':
      return rest ?? <Spread />
  }
}

function findSlot(): Element | null {
  return document.querySelector('aside.pk-frame-insp')
}

/** The editor frame's Inspector slot (`aside.pk-frame-insp`, 300 wide), drawn when the mode turns to Design, in the
 *  same commit as the table: the store reads it again once subscribed, after that commit. */
function useInspectorSlot(): Element | null {
  return useSyncExternalStore(subscribeMode, findSlot)
}

/**
 * Design's panel (Spec rd-prod-w3 §6 P22b): in the editor frame's Inspector slot, the panel of what is picked on the
 * spread (`panelOf`) with its header; the panels' bodies are their items' slots. `I` closes and opens it at once
 * (not while a field, a layer or a typed text frame takes the keys); with it closed the slot is empty, so the table
 * takes the room, and no button brings it back.
 */
export function PanelHost({ spreadId, panelRest, headerOf }: PanelHostProps) {
  const open = useSyncExternalStore(shown.subscribe, shown.get, shown.get)
  const book = useSyncExternalStore(
    subscribeBookStore,
    () => getBookStoreSnapshot().book,
  )
  const selection = useSyncExternalStore(
    subscribeFrameSelection,
    getFrameSelection,
  )
  const { pickedFrame } = useView()
  const slot = useInspectorSlot()

  // `I` lives while the frame has the slot to open
  useEffect(() => {
    if (slot === null) return undefined
    return registerKeymap([
      {
        id: 'design-inspector',
        chords: [{ key: 'i' }],
        off: [...EDITOR_SHORTCUT, 'layer-off'],
        run: flip,
      },
    ])
  }, [slot])

  if (slot === null || !open) return null
  const panel = panelOf(book, spreadId, pickedFrame, selection)
  const drawn =
    panel === null ? (
      (panelRest ?? null)
    ) : (
      <Inspector header={headerOf?.(panel) ?? panel.header}>
        {body(panel, panelRest)}
      </Inspector>
    )
  return createPortal(drawn, slot)
}
