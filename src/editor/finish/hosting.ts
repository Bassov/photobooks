import {
  loadHostingSummary,
  type HostingSummary,
} from '../../publish/credentials'

/** e2e only: the summary `finishTestApi` forces; `undefined` = not forced. */
let forced: HostingSummary | null | undefined

export function forceFinishHosting(
  summary: HostingSummary | null | undefined,
): void {
  forced = summary
}

/** The Finish sheet's hosting summary: the forced one, else IndexedDB's. */
export function loadFinishHosting(): Promise<HostingSummary | null> {
  return forced === undefined ? loadHostingSummary() : Promise.resolve(forced)
}
