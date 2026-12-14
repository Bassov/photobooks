import {
  browserJobClock,
  createJobStore,
  JOB_DONE_MS,
  JOB_PROGRESS_MS,
  type JobClock,
  type JobStore,
} from '../export/jobStore'
import type {
  PublishFailure,
  PublishPhase,
  PublishSummary,
} from './publishText'

/**
 * P42a: the phase and its counters behind a progress percent (the Finish
 * sheet's step). All three or none: absent until a progress names them.
 */
interface PublishStep {
  phase: PublishPhase
  done: number
  total: number
}

/** Designer spec in-app-publish §1: pill / dialog run state. */
export type PublishState =
  | { kind: 'idle' }
  | ({ kind: 'running'; percent: number } & Partial<PublishStep>)
  | { kind: 'done'; summary: PublishSummary; bookUrl: string; homeUrl: string }
  | { kind: 'failed'; failure: PublishFailure }

export type PublishEvent =
  | { type: 'start' }
  | { type: 'progress'; percent: number; step?: PublishStep }
  | { type: 'done'; summary: PublishSummary; bookUrl: string; homeUrl: string }
  | { type: 'failed'; failure: PublishFailure }
  /** "Published" has been shown long enough. */
  | { type: 'expire' }
  /** The user opened the failure. */
  | { type: 'seen' }

export const PUBLISH_IDLE: PublishState = { kind: 'idle' }

/** Progress reaches subscribers at most this often. */
export const PUBLISH_PROGRESS_MS = JOB_PROGRESS_MS
/** The check stays on the pill this long. */
export const PUBLISH_DONE_MS = JOB_DONE_MS

function sameStep(state: Partial<PublishStep>, step: PublishStep): boolean {
  return (
    state.phase === step.phase &&
    state.done === step.done &&
    state.total === step.total
  )
}

/**
 * Pure transitions; one run at a time, percent never goes back. A progress
 * at the same percent is taken only when it moves the step's counters.
 */
export function reducePublish(
  state: PublishState,
  event: PublishEvent,
): PublishState {
  switch (event.type) {
    case 'start':
      return state.kind === 'running' ? state : { kind: 'running', percent: 0 }
    case 'progress': {
      if (state.kind !== 'running' || event.percent < state.percent) {
        return state
      }
      const { step } = event
      if (
        event.percent === state.percent &&
        (step === undefined || sameStep(state, step))
      ) {
        return state
      }
      return { kind: 'running', percent: event.percent, ...step }
    }
    case 'done': {
      const { summary, bookUrl, homeUrl } = event
      return state.kind === 'running'
        ? { kind: 'done', summary, bookUrl, homeUrl }
        : state
    }
    case 'failed':
      return state.kind === 'running'
        ? { kind: 'failed', failure: event.failure }
        : state
    case 'expire':
      return state.kind === 'done' ? PUBLISH_IDLE : state
    case 'seen':
      return state.kind === 'failed' ? PUBLISH_IDLE : state
  }
}

export type PublishStore = JobStore<PublishState, PublishEvent>

/**
 * Job store over `reducePublish` (`createJobStore`); only `done` arms the
 * expiry, so a failure waits for `seen` with no timer.
 */
export function createPublishStore(clock: JobClock): PublishStore {
  return createJobStore(
    reducePublish,
    PUBLISH_IDLE,
    clock,
    (state) => state.kind === 'done',
  )
}

export const publishStore = createPublishStore(browserJobClock)

/** P7: whether a publish runs (the Export site pill waits for it). */
export function isPublishRunning(): boolean {
  return publishStore.getSnapshot().kind === 'running'
}
