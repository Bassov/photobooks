import './kit.css'
import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { configureProjectSession } from '../editor/projectSession'
import { createBrowserProjectSessionDeps } from '../editor/session/browserProjectSessionPlatform'
import { installStaleChunkReload } from '../editor/staleChunkSession'
import { enablePerfHooks, shouldEnablePerfHooks } from '../perf/exposePerf'
import { warmPhotoWorker } from '../photo/loadPhoto'
import { PolkaApp } from './PolkaApp'

interface MountPolkaOptions {
  getRootElement?: () => HTMLElement | null
  createRoot?: typeof createRoot
  configureSession?: (
    deps: ReturnType<typeof createBrowserProjectSessionDeps>,
  ) => void
  createSessionDeps?: typeof createBrowserProjectSessionDeps
  shouldEnablePerf?: typeof shouldEnablePerfHooks
  enablePerf?: typeof enablePerfHooks
  warmWorker?: typeof warmPhotoWorker
  installStaleChunk?: typeof installStaleChunkReload
}

/** The new tree's bootstrap: the session as the present tree sets it up, one size. */
export function mountPolka(options: MountPolkaOptions = {}): void {
  const configureSession = options.configureSession ?? configureProjectSession
  const createSessionDeps =
    options.createSessionDeps ?? createBrowserProjectSessionDeps
  const shouldEnablePerf = options.shouldEnablePerf ?? shouldEnablePerfHooks
  const enablePerf = options.enablePerf ?? enablePerfHooks
  const warmWorker = options.warmWorker ?? warmPhotoWorker
  const getRootElement =
    options.getRootElement ?? (() => document.getElementById('root'))
  const rootFactory = options.createRoot ?? createRoot

  configureSession(createSessionDeps())
  // a lazy part that no longer loads after a deploy: save the open book, then reload once (for the page's life)
  ;(options.installStaleChunk ?? installStaleChunkReload)()
  // TEST_FIXTURES_FLAG, written as the literal `import.meta.env` check so
  // Rollup folds it and the deploy build carries no sample hook chunk.
  if (import.meta.env.VITE_TEST_FIXTURES === '1') {
    void import('./sample/sampleTestApi').then((api) => {
      api.exposeSampleTestApi(window)
    })
    void import('./editor/paper/testing/paperTestApi')
    void import('./preview/previewTestApi')
  }
  if (shouldEnablePerf()) {
    enablePerf()
    warmWorker()
  }
  const rootElement = getRootElement()
  if (!rootElement) {
    throw new Error('Root element #root not found')
  }
  const tree: ReactNode = (
    <StrictMode>
      <PolkaApp />
    </StrictMode>
  )
  rootFactory(rootElement).render(tree)
}
