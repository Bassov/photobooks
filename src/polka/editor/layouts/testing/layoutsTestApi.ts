import { takeLayout } from '../useLayoutsBar'

/** e2e seam of the layouts (`e2e/polka-layouts-bar.spec.ts`): what the Layouts sheet's tile does until P15c. */
export interface LayoutsTestApi {
  /** Takes layout `id` for the spread, as a tile of the bar does (`takeLayout`). */
  take: (spreadId: string, id: string) => void
}

export const layoutsTestApi: LayoutsTestApi = { take: takeLayout }

declare global {
  interface Window {
    __polkaLayouts?: LayoutsTestApi
  }
}

// test builds import this module (`useLayoutsBar.ts`) and the import sets it
window.__polkaLayouts = layoutsTestApi
