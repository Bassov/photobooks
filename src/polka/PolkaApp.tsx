import { useEffect, useSyncExternalStore, type JSX } from 'react'
import {
  getProjectSessionSnapshot,
  subscribeProjectSession,
} from '../editor/projectSession'
import { startProductSession } from '../editor/session/startProductSession'
import './root.css'
import { EditorScreen } from './screens/editor'
import { LibraryScreen } from './screens/library'
import { UnsupportedScreen } from './screens/unsupported'
import { WelcomeScreen } from './screens/welcome'

type Surface = ReturnType<typeof getProjectSessionSnapshot>['surface']

/** One file per surface: each wave replaces its own screen. */
const SCREENS: Record<Surface, () => JSX.Element> = {
  unsupported: UnsupportedScreen,
  welcome: WelcomeScreen,
  library: LibraryScreen,
  editor: EditorScreen,
}

/** The new interface tree: the present session, Polka screens. */
export function PolkaApp() {
  const project = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSessionSnapshot,
    getProjectSessionSnapshot,
  )

  useEffect(() => {
    startProductSession()
  }, [])

  const Screen = SCREENS[project.surface]
  return (
    <main className="po-root" data-surface={project.surface}>
      <Screen />
    </main>
  )
}
