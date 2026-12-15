import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react'
import { LibraryScreen } from './editor/LibraryScreen'
import { UnsupportedBrowserScreen } from './editor/UnsupportedBrowserScreen'
import { WelcomeScreen } from './editor/WelcomeScreen'
import {
  getProjectSessionSnapshot,
  subscribeProjectSession,
} from './editor/projectSession'
import { startProductSession } from './editor/session/startProductSession'
import { loadTreePart, treeChunkRecovery } from './uiTree'

// The editor's own chunk, its CSS with it: the welcome and library screens
// mount without evaluating it (one ~100 ms task on CI inside the tree's).
const EditorShell = lazy(() =>
  loadTreePart(
    () =>
      import('./editor/EditorShell').then(({ EditorShell }) => ({
        default: EditorShell,
      })),
    treeChunkRecovery,
  ),
)

function App() {
  const project = useSyncExternalStore(
    subscribeProjectSession,
    getProjectSessionSnapshot,
    getProjectSessionSnapshot,
  )

  useEffect(() => {
    startProductSession()
  }, [])

  if (project.surface === 'unsupported') {
    return <UnsupportedBrowserScreen />
  }
  if (project.surface === 'welcome') {
    return <WelcomeScreen />
  }
  if (project.surface === 'library') {
    return <LibraryScreen />
  }
  return (
    <Suspense fallback={null}>
      <EditorShell />
    </Suspense>
  )
}

export default App
