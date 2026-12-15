import { choose } from '../../state/replace'

/** e2e seam of the spread (`e2e/polka-photo-bar.spec.ts`): what the tray's tile does until P10 draws it. */
export interface SpreadTestApi {
  /** A tray tile chosen while Replace is on: the photo `assetId` goes into the frame. */
  choose: (assetId: string) => void
}

export const spreadTestApi: SpreadTestApi = { choose }

declare global {
  interface Window {
    __polkaSpread?: SpreadTestApi
  }
}

// test builds import this module (`SpreadHost.tsx`) and the import sets it
window.__polkaSpread = spreadTestApi
