interface StoredSource {
  file: File
  cover: boolean
}

const sources = new Map<string, StoredSource>()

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

export function retainAssetSource(
  assetId: string,
  file: File,
  options: { cover?: boolean } = {},
): void {
  const prior = sources.get(assetId)?.file
  sources.set(assetId, { file, cover: options.cover === true })
  if (prior === file || retainListeners.size === 0) {
    return
  }
  if (retained.size === 0) {
    queueMicrotask(flushRetained)
  }
  retained.add(assetId)
}

export function getAssetSource(assetId: string): File | undefined {
  return sources.get(assetId)?.file
}

export function assetSourceCovers(assetId: string): boolean {
  return sources.get(assetId)?.cover === true
}

export function releaseAssetSource(assetId: string): void {
  sources.delete(assetId)
}

export function resetAssetSources(): void {
  sources.clear()
}
