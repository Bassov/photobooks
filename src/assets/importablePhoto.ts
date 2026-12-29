/**
 * A path the product imports as a photo by its name: no hidden segment (`.`),
 * a JPEG / PNG / WebP. `isAcceptedPhotoPath` and not HEIC, without the DOM
 * imports of `photo/pickPhotos`: the scan worker runs it. The walk's
 * first-photo signal and the no-photos answer use this one test.
 */
export function isImportablePhotoPath(relativePath: string): boolean {
  // the names the product reads as photos (HEIC/HEIF only show "not supported")
  return (
    /\.(?:jpe?g|png|webp)$/i.test(relativePath) &&
    !relativePath.split('/').some((segment) => segment.startsWith('.'))
  )
}
