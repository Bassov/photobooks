import { createImportFileError, type ImportFileError } from '../photo/assetPool'
import {
  fileHasHeicSignature,
  HEIC_UNSUPPORTED_MESSAGE,
  isKnownHeicFile,
} from '../photo/heic'
import { IMPORT_BODY_READ_CAP, mapWithConcurrency } from './importBodyReads'

/**
 * The HEIC files of an import that Chrome cannot open, found by their head alone (32 bytes, a HEIC `ftyp` box:
 * Polka runs on Chromium, which decodes no HEIC), each with its "not added" error. Only a drawn tile asks for its
 * photo's decode (thumbs-for-drawn-tiles), so a HEIC far from the view is named here, at import, not when its
 * failed decode would come. A head that cannot be read, or that is no HEIC box (a JPEG named `.heic`), is left to
 * its decode as before.
 */
export async function unopenableHeic(
  entries: readonly { assetId: string; file: File }[],
): Promise<Map<string, ImportFileError>> {
  const heic = entries.filter((entry) => isKnownHeicFile(entry.file))
  const boxed = new Set<string>()
  await mapWithConcurrency(heic, IMPORT_BODY_READ_CAP, async (entry) => {
    if (await fileHasHeicSignature(entry.file).catch(() => false))
      boxed.add(entry.assetId)
  })
  // named in the import's order, however the reads finished
  const found = new Map<string, ImportFileError>()
  for (const { assetId, file } of heic) {
    if (!boxed.has(assetId)) continue
    found.set(
      assetId,
      createImportFileError({
        name: file.name,
        message: HEIC_UNSUPPORTED_MESSAGE,
        reason: 'heic',
        assetId,
      }),
    )
  }
  return found
}
