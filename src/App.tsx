import { useEffect, useSyncExternalStore } from 'react'
import { EditorShell } from './editor/EditorShell'
import { LibraryScreen } from './editor/LibraryScreen'
import { UnsupportedBrowserScreen } from './editor/UnsupportedBrowserScreen'
import { WelcomeScreen } from './editor/WelcomeScreen'
import {
  getProjectSessionSnapshot,
  subscribeProjectSession,
} from './editor/projectSession'
import { startProductSession } from './editor/session/startProductSession'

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
  return <EditorShell />
}

export default App
