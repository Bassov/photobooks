import {
  exportSiteStore,
  type ExportSiteState,
} from '../export/exportSiteStore'
import type { JobStore } from '../export/jobStore'
import { printStore, type PrintState } from '../print/printStore'
import { publishStore, type PublishState } from '../publish/publishStore'

/** The job states the three old stores share (`kind` + a running percent). */
type JobState =
  | { kind: 'idle' }
  | { kind: 'running'; percent: number }
  | { kind: 'done' }
  | { kind: 'failed' }

type Fields<S, K> = Omit<Extract<S, { kind: K }>, 'kind'>

/**
 * One Finish run (rd-prod-w6 §4 P42a): at rest, running with the store's own
 * counters, or an end kept until the sheet has shown it. `unseen`: the end
 * came with the sheet closed and the sheet has not been opened since.
 */
type FinishRun<S extends JobState> =
  | { at: 'rest' }
  | ({ at: 'run'; pct: number } & Fields<S, 'running'>)
  | ({ at: 'done'; unseen: boolean } & Fields<S, 'done'>)
  | ({ at: 'fail'; unseen: boolean } & Fields<S, 'failed'>)

type FinishRunId = 'pdf' | 'publish' | 'site'

interface FinishRunsState {
  /** The Finish sheet is open. */
  open: boolean
  pdf: FinishRun<PrintState>
  publish: FinishRun<PublishState>
  site: FinishRun<ExportSiteState>
  /** One site job at a time: each waits while the other runs; a PDF never. */
  waits: { publish: boolean; site: boolean }
}

/** An end that came with the sheet closed (P42b's toasts). */
export interface HiddenEnd {
  run: FinishRunId
  at: 'done' | 'fail'
}

export interface FinishRunsStores {
  pdf: Pick<JobStore<PrintState, unknown>, 'getSnapshot' | 'subscribe'>
  publish: Pick<JobStore<PublishState, unknown>, 'getSnapshot' | 'subscribe'>
  site: Pick<JobStore<ExportSiteState, unknown>, 'getSnapshot' | 'subscribe'>
}

export interface FinishRuns {
  getSnapshot: () => FinishRunsState
  subscribe: (listener: () => void) => () => void
  /** Every end now shown is no longer `unseen`. */
  sheetOpened: () => void
  /** Every end has been shown: all go to `rest`; running runs stay. */
  sheetClosed: () => void
  onHiddenEnd: (listener: (end: HiddenEnd) => void) => () => void
}

const REST = { at: 'rest' } as const

/** The run a store's change leads to; `null` for idle (an end is kept). */
function runOf(
  state: JobState,
  open: boolean,
): Exclude<FinishRun<JobState>, { at: 'rest' }> | null {
  const { kind, ...fields } = state
  switch (kind) {
    case 'idle':
      return null
    case 'running':
      // `fields` lost the narrowing of `percent`; `state` keeps it.
      return {
        ...fields,
        at: 'run',
        pct: state.percent,
        percent: state.percent,
      }
    case 'done':
      return { at: 'done', unseen: !open, ...fields }
    case 'failed':
      return { at: 'fail', unseen: !open, ...fields }
  }
}

function seen<S extends JobState>(run: FinishRun<S>): FinishRun<S> {
  return run.at === 'done' || run.at === 'fail'
    ? { ...run, unseen: false }
    : run
}

function rested<S extends JobState>(run: FinishRun<S>): FinishRun<S> {
  return run.at === 'run' ? run : REST
}

function withWaits(state: Omit<FinishRunsState, 'waits'>): FinishRunsState {
  return {
    ...state,
    waits: {
      publish: state.site.at === 'run',
      site: state.publish.at === 'run',
    },
  }
}

/**
 * Listens to the three old stores and moves each run on their changes only:
 * what stands in a store at creation is `rest`, and a store's expiry back to
 * idle keeps the end here. Never dispatches into the old stores.
 */
export function createFinishRuns(stores: FinishRunsStores): FinishRuns {
  let state = withWaits({ open: false, pdf: REST, publish: REST, site: REST })
  const listeners = new Set<() => void>()
  const hiddenListeners = new Set<(end: HiddenEnd) => void>()

  const set = (next: FinishRunsState) => {
    state = next
    for (const listener of listeners) {
      listener()
    }
  }

  const watch = <K extends FinishRunId>(id: K, store: FinishRunsStores[K]) => {
    // A job store notifies only when its snapshot changes.
    store.subscribe(() => {
      const run = runOf(store.getSnapshot(), state.open)
      if (run === null) {
        return
      }
      set(withWaits({ ...state, [id]: run }))
      if (run.at !== 'run' && !state.open) {
        for (const listener of hiddenListeners) {
          listener({ run: id, at: run.at })
        }
      }
    })
  }
  watch('pdf', stores.pdf)
  watch('publish', stores.publish)
  watch('site', stores.site)

  return {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    sheetOpened() {
      set({
        ...state,
        open: true,
        pdf: seen(state.pdf),
        publish: seen(state.publish),
        site: seen(state.site),
      })
    },
    sheetClosed() {
      set(
        withWaits({
          open: false,
          pdf: rested(state.pdf),
          publish: rested(state.publish),
          site: rested(state.site),
        }),
      )
    },
    onHiddenEnd(listener) {
      hiddenListeners.add(listener)
      return () => {
        hiddenListeners.delete(listener)
      }
    },
  }
}

/** The editor's Finish runs over the three module stores. */
export const finishRuns = createFinishRuns({
  pdf: printStore,
  publish: publishStore,
  site: exportSiteStore,
})
