interface StoredSource {
  file: File
  cover: boolean
}

/**
 * Photo ids are unique inside one book only: the id is a counter that starts again at each page load plus the
 * file name, so two books can hold the same id for different files. Everything kept here by photo id lives under
 * the open book's scope (its id), read through `bindAssetScope`; another book never sees it.
 */
let readScope: () => string = () => ''
let seenScope = ''

type ScopeListener = (scope: string) => void

const scopeListeners = new Set<ScopeListener>()

/** Scope (the open book's id) → photo id → its session File. */
const sources = new Map<string, Map<string, StoredSource>>()

/** Install the read of the open book's id (the editor does it once). */
export function bindAssetScope(read: () => string): void {
  readScope = read
  seenScope = read()
}

/** The open book's scope; caches keyed by photo id key by it too. */
export function assetScope(): string {
  return readScope()
}

/** A photo id made unique across books: the open book's scope plus the id. */
export function scopedAssetKey(assetId: string): string {
  return `${readScope()}\n${assetId}`
}

/**
 * Hear when another book opens (the scope changes). Called from `noteAssetScope`, synchronously: a listener drops
 * or aborts work of the book left and defers its React notifies.
 */
export function subscribeAssetScope(listener: ScopeListener): () => void {
  scopeListeners.add(listener)
  return () => {
    scopeListeners.delete(listener)
  }
}

/** Compare the open book's scope with the last one seen; on a change tell the scope listeners. */
export function noteAssetScope(): void {
  const scope = readScope()
  if (scope === seenScope) {
    return
  }
  seenScope = scope
  for (const listener of scopeListeners) {
    listener(scope)
  }
}

function scopeSources(): Map<string, StoredSource> | undefined {
  return sources.get(readScope())
}

type RetainListener = (assetIds: ReadonlySet<string>) => void

const retainListeners = new Set<RetainListener>()
let retained = new Set<string>()

function flushRetained(): void {
  const ids = retained
  retained = new Set()
  for (const listener of retainListeners) {
    listener(ids)
  }
}

/**
 * The ids whose session File became readable, once per microtask. A reader that found no File (a thumb, the
 * missing marks) hears here that it can read now: a retain itself publishes no store.
 */
export function subscribeAssetSourceRetains(
  listener: RetainListener,
): () => void {
  retainListeners.add(listener)
  return () => {
    retainListeners.delete(listener)
  }
}

/** Keep `file` as the open book's source of `assetId`. */
export function retainAssetSource(
  assetId: string,
  file: File,
  options: { cover?: boolean } = {},
): void {
  const scope = readScope()
  let held = sources.get(scope)
  if (held === undefined) {
    held = new Map()
    sources.set(scope, held)
  }
  const prior = held.get(assetId)?.file
  held.set(assetId, { file, cover: options.cover === true })
  if (prior === file || retainListeners.size === 0) {
    return
  }
  if (retained.size === 0) {
    queueMicrotask(flushRetained)
  }
  retained.add(assetId)
}

/** The open book's session File of `assetId`; never one kept for another book. */
export function getAssetSource(assetId: string): File | undefined {
  return scopeSources()?.get(assetId)?.file
}

export function assetSourceCovers(assetId: string): boolean {
  return scopeSources()?.get(assetId)?.cover === true
}

export function releaseAssetSource(assetId: string): void {
  scopeSources()?.delete(assetId)
}

/** Drop every book's files (tests); the scope read stays bound. */
export function resetAssetSources(): void {
  sources.clear()
}
