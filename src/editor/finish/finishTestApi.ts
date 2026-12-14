import { exportSiteStore } from '../export/exportSiteStore'
import { printStore } from '../print/printStore'
import { publishStore } from '../publish/publishStore'
import { finishRuns } from './finishRuns'
import { forceFinishHosting } from './hosting'

interface FinishTestApi {
  /** Drive each old store (start / progress / done / failed) to hold a step. */
  dispatch: {
    pdf: typeof printStore.dispatch
    publish: typeof publishStore.dispatch
    site: typeof exportSiteStore.dispatch
  }
  /** Force the hosting summary (`undefined` reads IndexedDB again). */
  setHosting: typeof forceFinishHosting
  snapshot: typeof finishRuns.getSnapshot
}

/**
 * e2e / DEV seam for the Finish sheet (`window.__photobooksFinish`), behind
 * the session test API's guard; the deploy build folds it away.
 */
export function exposeFinishTestApi(win: Window): void {
  if (!(import.meta.env.DEV || import.meta.env.VITE_TEST_FIXTURES === '1')) {
    return
  }
  win.__photobooksFinish = {
    dispatch: {
      pdf: printStore.dispatch,
      publish: publishStore.dispatch,
      site: exportSiteStore.dispatch,
    },
    setHosting: forceFinishHosting,
    snapshot: finishRuns.getSnapshot,
  }
}

declare global {
  interface Window {
    __photobooksFinish?: FinishTestApi
  }
}
