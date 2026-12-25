import { getMakingSnapshot } from '../../../../editor/session/makingStore'
import { getShow, holdShow, type ShowPhase } from '../makingModel'

/** What the making counts now: its photos read of its total, and the show's cells (null: no making, no show). */
export interface MakingCounts {
  read: number | null
  total: number | null
  showTotal: number | null
}

/** e2e seam of the making (`e2e/polka-book-making.spec.ts`): the show held at a phase, the kit's still there;
 *  its counts read (`e2e/polka-thumbs-fling.spec.ts` logs them while the folder read is held). */
export interface MakingTestApi {
  hold: (phase: ShowPhase | null) => void
  counts: () => MakingCounts
}

export const makingTestApi: MakingTestApi = {
  hold: holdShow,
  counts: () => {
    const making = getMakingSnapshot()
    return {
      read: making?.read ?? null,
      total: making?.total ?? null,
      showTotal: getShow()?.total ?? null,
    }
  },
}

declare global {
  interface Window {
    __polkaMaking?: MakingTestApi
  }
}

// test builds import this module (`MakingHost.tsx`, at the app's start) and the import sets it
window.__polkaMaking = makingTestApi
