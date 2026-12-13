/**
 * Decodes a photo, paints it through `filter` (the editor's Adjust filter,
 * `adjustFilter`) on white and encodes it as a JPEG the PDF can embed.
 * For adjusted frames and for files pdf-lib cannot embed (WebP). The EXIF
 * orientation is applied (`createImageBitmap`), so the result is upright.
 * Undefined when the file does not decode or the context has no canvas.
 */
export type PhotoRasterizer = (
  bytes: Uint8Array,
  filter: string | undefined,
) => Promise<Uint8Array | undefined>

/** Print JPEG quality: visually lossless at print resolution. */
export const PRINT_JPEG_QUALITY = 0.95

export const rasterizePhoto: PhotoRasterizer = async (bytes, filter) => {
  let bitmap: ImageBitmap | undefined
  try {
    bitmap = await createImageBitmap(new Blob([bytes as BlobPart]))
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const ctx = canvas.getContext('2d')
    if (ctx === null) return undefined
    // JPEG has no alpha: transparent pixels print as paper.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, bitmap.width, bitmap.height)
    ctx.filter = filter ?? 'none'
    ctx.drawImage(bitmap, 0, 0)
    const blob = await canvas.convertToBlob({
      type: 'image/jpeg',
      quality: PRINT_JPEG_QUALITY,
    })
    return new Uint8Array(await blob.arrayBuffer())
  } catch {
    return undefined
  } finally {
    bitmap?.close()
  }
}
