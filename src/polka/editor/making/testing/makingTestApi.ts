import { holdShow, type ShowPhase } from '../makingModel'

/** e2e seam of the making (`e2e/polka-book-making.spec.ts`): the show held at a phase, the kit's still there. */
export interface MakingTestApi {
  hold: (phase: ShowPhase | null) => void
}

export const makingTestApi: MakingTestApi = { hold: holdShow }

declare global {
  interface Window {
    __polkaMaking?: MakingTestApi
  }
}

// test builds import this module (`MakingHost.tsx`, at the app's start) and the import sets it
window.__polkaMaking = makingTestApi
