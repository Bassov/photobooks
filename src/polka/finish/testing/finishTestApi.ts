import type { PreflightRow } from '../../../core'
import { exposeFinishTestApi } from '../../../editor/finish/finishTestApi'
import { forceFinishHosting } from '../../../editor/finish/hosting'
import type { HostingSummary } from '../../../publish/credentials'
import { checkSeam, type RunCheck } from '../useCheck'

/* e2e only (VITE_TEST_FIXTURES): the Finish sheet's seams. The check can be held (`checking` stays) and its rows
   forced; the hosting summary forced. */

const realRun = checkSeam.run
let holding = false
const waiting: (() => void)[] = []

const gate =
  (run: RunCheck): RunCheck =>
  async (on, layout) => {
    if (holding) {
      await new Promise<void>((resolve) => {
        waiting.push(resolve)
      })
    }
    return run(on, layout)
  }

checkSeam.run = gate(realRun)

export const finishTestApi = {
  /** Checks started from now on wait for `release`. */
  hold(): void {
    holding = true
  },
  release(): void {
    holding = false
    for (const go of waiting.splice(0)) go()
  },
  /** The check's rows from now on (`null`: it threw); `undefined`: the real check again. */
  rows(rows: readonly PreflightRow[] | null | undefined): void {
    checkSeam.run = gate(
      rows === undefined ? realRun : () => Promise.resolve(rows),
    )
  },
  hosting(summary: HostingSummary | null | undefined): void {
    forceFinishHosting(summary)
  },
}

declare global {
  interface Window {
    __polkaFinish?: typeof finishTestApi
  }
}

window.__polkaFinish = finishTestApi
// the runs' own seam (P42a, `__photobooksFinish`): the PDF run held or forced at a step (Spec rd-prod-w6 §6 P40)
exposeFinishTestApi(window)
