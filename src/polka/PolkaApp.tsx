import {
  useDeferredValue,
  useEffect,
  useSyncExternalStore,
  type JSX,
} from 'react'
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
import { ShownSurface } from './start/startState'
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

  // The session publishes through useSyncExternalStore, which renders in one
  // task: a new surface (Start → the editor of a freshly made book) would mount
  // the whole screen in one long frame. The deferred value renders it in a
  // background pass React slices; the old screen stands until it commits.
  const surface = useDeferredValue(project.surface)
  const Screen = SCREENS[surface]
  // Settings is a layer over the standing screen, not a surface (rd-prod-w7 §2 R3)
  return (
    <main className="po-root" data-surface={surface}>
      <SettingsLayer surface={surface}>
        <ShownSurface.Provider value={surface}>
          <Screen />
        </ShownSurface.Provider>
      </SettingsLayer>
    </main>
  )
}
