import { setFrameSelection } from '../../../../../editor/frameSelection'

/** e2e seam of Design's panel (`e2e/polka-design-inspector.spec.ts`): frames are picked through the selection
 *  store until click-selection (P23a) is there to use. */
export interface PanelTestApi {
  /** Pick `frameIds` on `spreadId` (none: nothing picked). */
  pick: (spreadId: string, frameIds: readonly string[]) => void
}

export const panelTestApi: PanelTestApi = {
  pick: (spreadId, frameIds) => {
    setFrameSelection(
      frameIds.length === 0 ? null : { spreadId, frameIds: [...frameIds] },
    )
  },
}

declare global {
  interface Window {
    __polkaPanel?: PanelTestApi
  }
}

// test builds import this module (`slots/Several.tsx`) and the import sets it
window.__polkaPanel = panelTestApi
