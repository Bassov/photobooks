import type { LayoutSlotPct } from '../../../../core'
import { addSavedTemplate } from '../../../../editor/savedTemplates'
import { takeLayout } from '../useLayoutsBar'

/** e2e seam of the layouts (`e2e/polka-layouts-bar.spec.ts`, `e2e/polka-layouts-sheet.spec.ts`). */
export interface LayoutsTestApi {
  /** Takes layout `id` for the spread, as a tile of the bar does (`takeLayout`). */
  take: (spreadId: string, id: string) => void
  /** Keeps a template in `My templates` (the sheet's Save is P16b's); its id. */
  addTemplate: (
    name: string,
    slots: readonly LayoutSlotPct[],
    pages: 1 | 2,
  ) => string
}

export const layoutsTestApi: LayoutsTestApi = {
  take: takeLayout,
  addTemplate: (name, slots, pages) => addSavedTemplate(name, slots, pages).id,
}

declare global {
  interface Window {
    __polkaLayouts?: LayoutsTestApi
  }
}

// test builds import this module (`useLayoutsBar.ts`) and the import sets it
window.__polkaLayouts = layoutsTestApi
