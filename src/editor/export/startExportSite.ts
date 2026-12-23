import { getDerivative, requestDerivatives } from '../../derivatives/pool'
import { getAssetSource } from '../../photo/assetSources'
import { createSiteExportWorker } from '../../site/export/createSiteExportWorker'
import type { SiteExportMessage } from '../../site/export/site-export.worker'
import { getRegisteredAssetSource } from '../assetSourceRegistry'
import { getBookStoreSnapshot } from '../bookStore'
import { getOpenLibrary } from '../projectSession'
import { requestFolderWrite } from './exportSiteFolder'
import { runExportSite, type SiteDerivativeDeps } from './exportSiteRun'
import { exportSiteStore } from './exportSiteStore'
import { loadSiteViewerBundle } from './siteViewerBundle'

/**
 * Whether `file`'s bytes can still be read. A session `File` outlives its file on disk: once the file is
 * deleted or changed, every read throws (`NotFoundError` / `NotReadableError`), so a caller handed it would fail
 * later, inside a worker, for the whole run.
 */
async function readable(file: Blob): Promise<boolean> {
  try {
    await file.slice(0, 1).arrayBuffer()
    return true
  } catch {
    return false
  }
}

/**
 * Session file, else the registered photo folder; any book's asset record (Export, Publish, Print and its
 * check). Throws when neither holds a readable file: the photo is missing.
 */
export const readSource: SiteDerivativeDeps['readSource'] = async (
  assetId,
  asset,
) => {
  const retained = getAssetSource(assetId)
  if (retained !== undefined && (await readable(retained))) {
    return retained
  }
  const { sourceRootId, relativePath } = asset
  if (sourceRootId !== undefined && relativePath !== undefined) {
    const resolved = await getRegisteredAssetSource(sourceRootId)?.resolveFile(
      sourceRootId,
      relativePath,
    )
    if (resolved?.ok === true && (await readable(resolved.value))) {
      return resolved.value
    }
  }
  throw new Error('Photo source unavailable')
}

function runInWorker(
  request: Parameters<Parameters<typeof runExportSite>[0]['runWorker']>[0],
  transfer: Transferable[],
  onMessage: (message: SiteExportMessage) => void,
): void {
  const worker = createSiteExportWorker()
  worker.onmessage = (event: MessageEvent<SiteExportMessage>) => {
    onMessage(event.data)
    if (!('phase' in event.data)) {
      worker.terminate()
    }
  }
  worker.onerror = () => {
    onMessage({ failed: { code: 'unknown' } })
    worker.terminate()
  }
  worker.postMessage(request, transfer)
}

/** Export the open book (and the other published ones) into `folder/dist/`. Call from the Export click. */
export function startExportSite(folder: FileSystemDirectoryHandle): void {
  void runExportSite({
    book: getBookStoreSnapshot().book,
    storage: getOpenLibrary()?.storage ?? null,
    folder,
    now: () => Date.now(),
    requestWrite: requestFolderWrite,
    derivatives: {
      request: requestDerivatives,
      get: getDerivative,
      readSource,
    },
    loadViewer: () =>
      loadSiteViewerBundle((url) => fetch(url), import.meta.env.BASE_URL),
    runWorker: runInWorker,
    dispatch: exportSiteStore.dispatch,
  })
}
