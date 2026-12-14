import type { CheckCode } from '../../publish/credentials'
import type { RowState, SetupPlan, SetupRow } from '../../publish/provision'
import { setupWords, type SetupWordCode } from './hostingWords'

/* The hosting machines' seam for e2e (rd-prod-w7 P45a): hold a check, answer it with a code, hold the setup at a
   row, fail a row. Each hook fires once. Inert outside dev and test-fixture builds: the guards are literal so
   Rollup folds them away in production. */

type Answer = CheckCode | 'ok'

interface Seam {
  /** The next check waits for `answerCheck`. */
  holdCheck?: boolean
  /** A check waiting for its answer. */
  waiting?: ((answer: Answer) => void) | undefined
  /** Answered before the held check started. */
  early?: Answer | undefined
  holdRow?: SetupRow | undefined
  release?: (() => void) | undefined
  failRow?: { row: SetupRow; code: SetupWordCode } | undefined
}

let seam: Seam = {}

/** Dev and test-fixture builds only; literal, so the production build folds it to `false`. */
function seamsOn(): boolean {
  return import.meta.env.DEV || import.meta.env.VITE_TEST_FIXTURES === '1'
}

/**
 * Before a check: `undefined` runs the real one (no hold, or answered `ok`), a code stands for its answer.
 */
export async function checkGate(): Promise<CheckCode | undefined> {
  if (!seamsOn() || seam.holdCheck !== true) return undefined
  seam.holdCheck = false
  const early = seam.early
  seam.early = undefined
  const answer =
    early ??
    (await new Promise<Answer>((resolve) => {
      seam.waiting = resolve
    }))
  return answer === 'ok' ? undefined : answer
}

/**
 * `rows` with the armed hooks: a held row waits on its `running` until `releaseSetup` (or the run's cancel); a
 * failed row reports its code instead of running. Both act before the row's own call is made.
 */
export async function* seamRows(
  rows: AsyncGenerator<RowState>,
  plan: Pick<SetupPlan, 'host' | 'bucket' | 'zone'>,
  signal: AbortSignal,
): AsyncGenerator<RowState> {
  if (!seamsOn()) {
    yield* rows
    return
  }
  for await (const state of rows) {
    yield state
    // A row's first state is its `running`: the hooks fire there, before the row's call.
    const fail = seam.failRow
    if (fail?.row === state.row) {
      seam.failRow = undefined
      await rows.return(undefined)
      yield {
        row: state.row,
        state: 'failed',
        code: fail.code,
        message: setupWords(fail.code, plan),
      }
      return
    }
    if (seam.holdRow === state.row) {
      seam.holdRow = undefined
      await new Promise<void>((resolve) => {
        seam.release = resolve
        signal.addEventListener('abort', () => {
          resolve()
        })
      })
      seam.release = undefined
      if (signal.aborted) {
        // Cancelled while held: the row's own call never starts.
        await rows.return(undefined)
        return
      }
    }
  }
}

export interface HostingTestApi {
  holdCheck: () => void
  answerCheck: (answer: Answer) => void
  holdSetupAt: (row: SetupRow) => void
  releaseSetup: () => void
  failSetupRow: (row: SetupRow, code: SetupWordCode) => void
  /** Disarms every hook. */
  reset: () => void
}

export const hostingTestApi: HostingTestApi = {
  holdCheck: () => {
    seam.holdCheck = true
  },
  answerCheck: (answer) => {
    const waiting = seam.waiting
    seam.waiting = undefined
    if (waiting !== undefined) waiting(answer)
    else if (seam.holdCheck === true) seam.early = answer
  },
  holdSetupAt: (row) => {
    seam.holdRow = row
  },
  releaseSetup: () => {
    seam.release?.()
  },
  failSetupRow: (row, code) => {
    seam.failRow = { row, code }
  },
  reset: () => {
    seam.release?.()
    seam = {}
  },
}

declare global {
  interface Window {
    __photobooksHosting?: HostingTestApi
  }
}

export function exposeHostingTestApi(win: Window): void {
  if (seamsOn()) win.__photobooksHosting = hostingTestApi
}
