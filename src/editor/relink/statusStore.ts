import type { AssetMatchStatus } from '../../assets'
import { createProgressBatcher } from './progressBatch'

export type RelinkStatus = AssetMatchStatus

type Listener = () => void

const statuses = new Map<string, RelinkStatus>()
const foundIds = new Set<string>()
/** Immutable snapshots for useSyncExternalStore (same Map/Set identity never updates). */
let statusesSnapshot: ReadonlyMap<string, RelinkStatus> = new Map()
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

function publishStatuses(): void {
  statusesSnapshot = new Map(statuses)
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
  statuses.clear()
  for (const [id, status] of next) {
    statuses.set(id, status)
  }
  publishStatuses()
}

export function patchRelinkStatus(assetId: string, status: RelinkStatus): void {
  if (statuses.get(assetId) === status) {
    return
  }
  statuses.set(assetId, status)
  publishStatuses()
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
  statuses.clear()
  foundIds.clear()
  statusesSnapshot = new Map()
  foundSnapshot = new Set()
  dialogOpen = false
  progress = null
  emit()
}
