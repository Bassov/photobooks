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
import { SettingsLayer } from './settings/SettingsLayer'
import { exposeSettingsTestApi } from './settings/settingsTestApi'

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
    exposeSettingsTestApi(window)
  }, [])

  const Screen = SCREENS[project.surface]
  // Settings is a layer over the standing screen, not a surface (rd-prod-w7 §2 R3)
  return (
    <main className="po-root" data-surface={project.surface}>
      <SettingsLayer surface={project.surface}>
        <Screen />
      </SettingsLayer>
    </main>
  )
}
