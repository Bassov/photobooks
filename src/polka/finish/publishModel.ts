import type { FinishRuns } from '../../editor/finish/finishRuns'
import type {
  PublishFailure,
  PublishPhase,
  PublishSummary,
} from '../../editor/publish/publishText'
import { formatBytes } from '../../photo/formatBytes'
import type { HostingSummary } from '../../publish/credentials'
import {
  answered,
  counts,
  denied,
  goesTo,
  noBucket,
  online,
  PUBLISH_WORDS,
  wentUp,
  type PublishCardWords,
} from '../kitFinish'

/* Publish online's props from the hosting, the run and the published record (Spec rd-prod-w6 §7 P41, the kit's
   `in-app-publish` IP01–IP08): the kit draws, this says what. Pure. */

/** The publish run as `finishRuns` keeps it. */
export type PublishRun = ReturnType<FinishRuns['getSnapshot']>['publish']

/** The card as drawn (the kit's `PublishCardShown`): at rest, running (its step), done, or failed (the reason, and
 *  whether Settings fixes it). */
export type PublishShown =
  | { at: 'rest' }
  | { at: 'run'; pct: number; step: string }
  | { at: 'done' }
  | { at: 'fail'; reason: string; inSettings: boolean }

/** The hosting's address as the card names it (`photos.example.com`). */
export function hostOf(publicBaseUrl: string): string {
  try {
    return new URL(publicBaseUrl).host
  } catch {
    return publicBaseUrl
  }
}

/** An address without its scheme (`photos.example.com/books/lake/`): the line to copy shows it so. */
export function withoutScheme(url: string): string {
  return url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
}

/** The worker's step in the website's own words (the kit's clock plays three; `finish` is the product's fourth). */
const STEPS: Record<PublishPhase, string> = {
  prepare: 'Preparing web images',
  render: 'Rendering pages',
  upload: 'Uploading changed files',
  finish: 'Finishing',
}

/** What a running publish says it does; before the first step, it prepares. */
export function publishStep(phase: PublishPhase | undefined): string {
  return STEPS[phase ?? 'prepare']
}

/** The first sentence of `wentUp`: the host did not answer. */
const NO_ANSWER = 'Cloudflare did not answer in 30 seconds.'

/** How many files went up before a failure that `Try again` continues (the second sentence of `wentUp`). */
function sentTail(sent: number, total: number): string {
  return wentUp(sent, total).slice(NO_ANSWER.length + 1)
}

/** The host's own answer out of the worker's message (`Cloudflare answered 503 SlowDown. …`). */
function answerOf(failure: PublishFailure): string {
  const m = /^Cloudflare answered (\d+) (.+?)\.(?:\s|$)/.exec(failure.message)
  if (m !== null) return answered(Number(m[1]), m[2] ?? '')
  return failure.status === undefined
    ? 'Something went wrong.'
    : `Cloudflare answered ${String(failure.status)}.`
}

/** The four reasons Settings fixes: the key, its access, the bucket, the CORS policy. */
const IN_SETTINGS = new Set<PublishFailure['code']>([
  'key',
  'denied',
  'bucket',
  'cors',
])

/** Why publishing did not finish (IP06, IP07), with the bucket's real name. */
export function failReason(failure: PublishFailure, bucket: string): string {
  const { code, sent, total } = failure
  if (code === 'timeout') return sent > 0 ? wentUp(sent, total) : NO_ANSWER
  let cause: string
  switch (code) {
    case 'key':
      return PUBLISH_WORDS.why.key
    case 'cors':
      return PUBLISH_WORDS.why.cors
    case 'denied':
      return denied(bucket)
    case 'bucket':
      return noBucket(bucket)
    case 'offline':
      cause = PUBLISH_WORDS.why.offline
      break
    case 'build':
      cause = PUBLISH_WORDS.why.build
      break
    default:
      cause = answerOf(failure)
  }
  return sent > 0 ? `${cause} ${sentTail(sent, total)}` : cause
}

/** A run that ended because nothing is connected: the card is at rest without hosting (IP01). */
function unconnected(run: PublishRun): boolean {
  return run.at === 'fail' && run.failure.code === 'unconnected'
}

/** Hosting is connected: a summary is kept and the last run did not find it missing. */
export function hasHosting(
  hosting: HostingSummary | null,
  run: PublishRun,
): boolean {
  return hosting !== null && !unconnected(run)
}

/** The card as the kit draws it from the run. */
export function publishShownOf(run: PublishRun, bucket: string): PublishShown {
  switch (run.at) {
    case 'rest':
      return run
    case 'run':
      return { at: 'run', pct: run.pct, step: publishStep(run.phase) }
    case 'done':
      return { at: 'done' }
    case 'fail':
      return unconnected(run)
        ? { at: 'rest' }
        : {
            at: 'fail',
            reason: failReason(run.failure, bucket),
            inSettings: IN_SETTINGS.has(run.failure.code),
          }
  }
}

/** What went up, then today's sentence about the files removed. */
export function countsOf(summary: PublishSummary): string {
  const said = counts(
    summary.uploaded,
    formatBytes(summary.bytes),
    summary.unchanged,
  )
  if (summary.removed === 0) return said
  const from =
    summary.removedFrom === undefined || summary.removedFrom === ''
      ? ''
      : ` from “${summary.removedFrom}”`
  return `${said} ${String(summary.removed)} removed${from}.`
}

/** The card's words: where the book goes or already is, and a done run's address and counts. */
export function publishWordsOf(
  title: string,
  hosting: HostingSummary | null,
  run: PublishRun,
): PublishCardWords {
  const host = hosting === null ? '' : hostOf(hosting.publicBaseUrl)
  return {
    ...PUBLISH_WORDS,
    line: goesTo(title, host),
    online: online(title, host),
    address: run.at === 'done' ? withoutScheme(run.bookUrl) : '',
    counts: run.at === 'done' ? countsOf(run.summary) : '',
  }
}
