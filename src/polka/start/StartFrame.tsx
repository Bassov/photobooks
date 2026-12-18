import {
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { tryRestore } from '../../editor/projectSession'
import { ToastQueue } from '../kit'
import { type FolderDrop, StartBar, StartScreen } from '../kitStart'
import { ShortcutsHost } from '../shortcuts/ShortcutsHost'
import { withShortcuts } from '../shortcuts/sheet'
import {
  onStartMenu,
  START_ERROR_KEY,
  startErrorToast,
  startMenuOff,
  StartToasts,
  useProjectSnapshot,
} from './startState'
import './start.css'

const retryRestore = () => {
  void tryRestore()
}

/** No screen's drop (the session not read yet): no frame, nothing refused. */
const NO_DROP: FolderDrop = { over: false, handlers: {} }

/** "…" `Shortcuts` opens the sheet over Start (P20, the kit's `DemoStartBar`). */
const onMenu = withShortcuts(onStartMenu)

export interface StartFrameProps {
  /** The session is not read yet: the bar alone, `aria-busy` on the root. */
  busy?: boolean
  /** A folder carried over the window (the screen's `useFolderDrop`). */
  drop?: FolderDrop
  children?: ReactNode
}

/** The kit's Start screen around a product screen: the bar, the session's
 *  toasts, the root filling the window (no `size`). */
export function StartFrame({
  busy = false,
  drop = NO_DROP,
  children,
}: StartFrameProps) {
  const project = useProjectSnapshot()
  const { homeError, accessPhase } = project
  const [own] = useState(() => new ToastQueue())
  const toasts = useContext(StartToasts) ?? own
  const bar = useRef<HTMLElement>(null)

  useEffect(() => {
    const toast = startErrorToast({ homeError, accessPhase }, retryRestore)
    if (toast === null) {
      toasts.close(START_ERROR_KEY)
    } else {
      toasts.add(toast)
    }
  }, [toasts, homeError, accessPhase])

  // The kit's root has no busy prop: the bar finds it.
  useLayoutEffect(() => {
    const root = bar.current?.closest('.pk-start')
    if (busy) {
      root?.setAttribute('aria-busy', 'true')
    } else {
      root?.removeAttribute('aria-busy')
    }
  }, [busy])

  return (
    <StartScreen
      bar={
        <>
          <StartBar ref={bar} off={startMenuOff(project)} onMenu={onMenu} />
          <ShortcutsHost holder=".pk-start" />
        </>
      }
      drop={busy ? NO_DROP : drop}
      toasts={toasts}
    >
      {busy ? null : children}
    </StartScreen>
  )
}
