import { holdLibraryReadsForTests } from './libraryModel'
import { close, open, pick } from './settingsStore'

interface SettingsTestApi {
  open: typeof open
  close: typeof close
  pick: typeof pick
  /** Holds the Library's reads (count, cache) until the returned function is called. */
  holdReads: typeof holdLibraryReadsForTests
}

declare global {
  interface Window {
    __polkaSettings?: SettingsTestApi
  }
}

/** Settings' e2e seam (rd-prod-w7 §2: until P43c the "…" rows are off, Settings opens through here), behind the
 *  session's test-API guard. */
export function exposeSettingsTestApi(win: Window): void {
  if (!(import.meta.env.DEV || import.meta.env.VITE_TEST_FIXTURES === '1')) {
    return
  }
  win.__polkaSettings = {
    open,
    close,
    pick,
    holdReads: holdLibraryReadsForTests,
  }
}
