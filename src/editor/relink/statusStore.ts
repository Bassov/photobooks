import type { AssetMatchStatus } from '../../assets'
import { createProgressBatcher } from './progressBatch'

export type RelinkStatus = AssetMatchStatus

type Listener = () => void

/** The statuses; once published they are the snapshot, and the next change writes a copy (copy on write): a publish
 *  makes at most one copy of the Map, however many photos it changes (relink-detect-linear). */
let statuses = new Map<string, RelinkStatus>()
let statusesShared = true
const foundIds = new Set<string>()
/** Immutable snapshots for useSyncExternalStore (same Map/Set identity never updates). */
let statusesSnapshot: ReadonlyMap<string, RelinkStatus> = statuses
let foundSnapshot: ReadonlySet<string> = new Set()
const listeners = new Set<Listener>()
let dialogOpen = false
let progress: RelinkProgress | null = null

export interface RelinkProgress {
  total: number
  completed: number
  running: boolean
}

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

function writableStatuses(): Map<string, RelinkStatus> {
  if (statusesShared) {
    statuses = new Map(statuses)
    statusesShared = false
  }
  return statuses
}

function publishStatuses(): void {
  statusesSnapshot = statuses
  statusesShared = true
  emit()
}

function publishFound(): void {
  foundSnapshot = new Set(foundIds)
  emit()
}

const progressBatcher = createProgressBatcher((next) => {
  progress = next
  emit()
})

export function subscribeRelink(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getRelinkStatuses(): ReadonlyMap<string, RelinkStatus> {
  return statusesSnapshot
}

export function getRelinkStatus(assetId: string): RelinkStatus | undefined {
  return statuses.get(assetId)
}

export function isRelinkDialogOpen(): boolean {
  return dialogOpen
}

export function getRelinkProgress(): RelinkProgress | null {
  return progress
}

export function getFoundRelinkIds(): ReadonlySet<string> {
  return foundSnapshot
}

export function markRelinkFound(ids: readonly string[]): void {
  let changed = false
  for (const id of ids) {
    if (!foundIds.has(id)) {
      foundIds.add(id)
      changed = true
    }
  }
  if (!changed) {
    return
  }
  publishFound()
}

export function clearRelinkFound(): void {
  if (foundIds.size === 0) {
    return
  }
  foundIds.clear()
  publishFound()
}

export function setRelinkDialogOpen(open: boolean): void {
  if (dialogOpen === open) {
    return
  }
  dialogOpen = open
  emit()
}

export function setRelinkProgress(next: RelinkProgress | null): void {
  progressBatcher.schedule(next)
}

function sameStatuses(next: ReadonlyMap<string, RelinkStatus>): boolean {
  if (next.size !== statuses.size) return false
  for (const [id, status] of next) {
    if (statuses.get(id) !== status) return false
  }
  return true
}

/** Replace all statuses; drops keys not present in `next`. The same statuses publish nothing: the detect runs again
 *  as each photo's file attaches, and a new snapshot of the same statuses made every page, cover and the tray read
 *  them again (tray-derives-changed-photos allocation sample). */
export function replaceRelinkStatuses(
  next: ReadonlyMap<string, RelinkStatus>,
): void {
  if (sameStatuses(next)) return
  // the caller may keep and change `next`: the store holds its own copy, which is the publish's one copy
  statuses = new Map(next)
  publishStatuses()
}

export function patchRelinkStatus(assetId: string, status: RelinkStatus): void {
  if (statuses.get(assetId) === status) {
    return
  }
  writableStatuses().set(assetId, status)
  publishStatuses()
}

let publishFrame: number | null = null

function cancelPublishFrame(): void {
  if (publishFrame !== null) {
    cancelAnimationFrame(publishFrame)
    publishFrame = null
  }
}

/** Drop the statuses of `assetIds`. The store reads them gone at once; the snapshot is published on the next frame,
 *  once for every drop of that frame: files attach one by one in their own tasks, and a snapshot per file copied
 *  the whole map of thousands of missing photos per file (relink-detect-linear). Ids without a status change nothing. */
export function dropRelinkStatuses(assetIds: Iterable<string>): void {
  for (const id of assetIds) {
    if (statuses.has(id)) {
      writableStatuses().delete(id)
    }
  }
  // nothing unpublished (no drop changed a status), or a frame already publishes it
  if (statusesShared || publishFrame !== null) return
  publishFrame = requestAnimationFrame(() => {
    publishFrame = null
    // another publish since the drop already holds it
    if (!statusesShared) publishStatuses()
  })
}

export function problemAssetIds(): string[] {
  const ids: string[] = []
  for (const [id, status] of statuses) {
    if (status === 'missing' || status === 'modified') {
      ids.push(id)
    }
  }
  return ids
}

export function missingCount(): number {
  let count = 0
  for (const status of statuses.values()) {
    if (status === 'missing') {
      count += 1
    }
  }
  return count
}

export function resetRelinkStore(): void {
  progressBatcher.reset()
  cancelPublishFrame()
  statuses = new Map()
  statusesShared = true
  foundIds.clear()
  statusesSnapshot = statuses
  foundSnapshot = new Set()
  dialogOpen = false
  progress = null
  emit()
}
