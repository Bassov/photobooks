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
import {
  type FolderDrop,
  StartBar,
  type StartBarProps,
  StartScreen,
} from '../kitStart'
import {
  START_ERROR_KEY,
  startErrorToast,
  StartToasts,
  useProjectSnapshot,
} from './startState'
import './start.css'

const retryRestore = () => {
  void tryRestore()
}

/** No screen's drop (the session not read yet): no frame, nothing refused. */
const NO_DROP: FolderDrop = { over: false, handlers: {} }

/** `Shortcuts` and `Settings` are off rows until P20 and P43 ship their screens. */
const OFF_ROWS: NonNullable<StartBarProps['off']> = ['shortcuts', 'settings']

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
  const { homeError, accessPhase } = useProjectSnapshot()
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
      bar={<StartBar ref={bar} off={OFF_ROWS} />}
      drop={busy ? NO_DROP : drop}
      toasts={toasts}
    >
      {busy ? null : children}
    </StartScreen>
  )
}
