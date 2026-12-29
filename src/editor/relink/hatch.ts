import {
  getRelinkStatus,
  getRelinkStatuses,
  problemAssetIds,
  type RelinkStatus,
} from './statusStore'

/**
 * Whether a frame should show the missing hatch for `assetId`, given the
 * current problem-id revision string from `problemAssetIds().join('\\0')`.
 */
export function assetShowsMissingHatch(
  assetId: string,
  problemRevision: string,
  status: RelinkStatus | undefined,
): boolean {
  if (status !== 'missing') {
    return false
  }
  if (problemRevision.length === 0) {
    return false
  }
  return problemRevision.split('\0').includes(assetId)
}

export function problemRevisionFromIds(ids: readonly string[]): string {
  return ids.join('\0')
}

let revisionOf: ReadonlyMap<string, RelinkStatus> | null = null
let revision = ''

/** Snapshot getter for ConnectedSpreadView useSyncExternalStore: made once per published statuses snapshot. Every
 *  relink emit (a progress step too) asks each page, cover and panel for it, and making it anew each time was the
 *  largest maker of garbage while a reopened book's thumbs land (tray-derives-changed-photos allocation sample). */
export function getProblemRevisionSnapshot(): string {
  const now = getRelinkStatuses()
  if (now !== revisionOf) {
    revisionOf = now
    revision = problemRevisionFromIds(problemAssetIds())
  }
  return revision
}

/** Predicate factory so SpreadView hatch wiring stays a one-liner. */
export function missingAssetChecker(
  problemRevision: string,
): (assetId: string) => boolean {
  return (assetId) =>
    assetShowsMissingHatch(assetId, problemRevision, getRelinkStatus(assetId))
}
