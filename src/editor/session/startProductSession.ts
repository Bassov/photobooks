import { getBrowserSupport } from '../browserSupport'
import { loadPainterFixture } from '../bookStore'
import { isPainterFixtureQuery } from '../painterFixtureQuery'
import {
  attachOpfsTestLibrary,
  enterUnsupportedSurface,
  exposeProjectSessionTestApi,
  startSessionEditor,
  tryRestore,
} from '../projectSession'

function isTestLibraryQuery(): boolean {
  return new URLSearchParams(window.location.search).has('testLibrary')
}

async function ensureTestLibrary(): Promise<void> {
  const restored = await tryRestore()
  if (restored.ok && restored.value !== null) {
    return
  }
  await attachOpfsTestLibrary()
}

/**
 * The start of a product session, shared by both interface trees (run once
 * on mount): test API, painter fixture, test library, browser support, then
 * restore of the last library.
 */
export function startProductSession(): void {
  exposeProjectSessionTestApi()
  if (isPainterFixtureQuery()) {
    startSessionEditor()
    loadPainterFixture()
    return
  }
  if (isTestLibraryQuery()) {
    void ensureTestLibrary()
    return
  }
  if (!getBrowserSupport().supported) {
    enterUnsupportedSurface()
    return
  }
  void tryRestore()
}
