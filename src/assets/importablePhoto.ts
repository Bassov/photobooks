/** The names the product reads as photos (HEIC/HEIF only show "not supported"). */
const IMPORTABLE_PHOTO_NAME = /\.(?:jpe?g|png|webp)$/i

/**
 * A path the product imports as a photo by its name: no hidden segment (`.`),
 * a JPEG / PNG / WebP. `isAcceptedPhotoPath` and not HEIC, without the DOM
 * imports of `photo/pickPhotos`: the scan worker runs it. The walk's
 * first-photo signal and the no-photos answer use this one test.
 */
export function isImportablePhotoPath(relativePath: string): boolean {
  return (
    IMPORTABLE_PHOTO_NAME.test(relativePath) &&
    !relativePath.split('/').some((segment) => segment.startsWith('.'))
  )
}
