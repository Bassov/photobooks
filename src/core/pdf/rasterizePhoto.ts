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

/** Bytes `decodesForPrint` reads to tell a JPEG or a PNG. */
const SIGNATURE_BYTES = 8

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/**
 * Whether the painter can print `blob`: a JPEG or a PNG goes in as is (by its
 * signature, not decoded here); any other file (WebP, HEIC) only if this
 * runtime's `createImageBitmap`, the rasterizer's decoder, opens it.
 */
export async function decodesForPrint(blob: Blob): Promise<boolean> {
  const head = new Uint8Array(
    await blob.slice(0, SIGNATURE_BYTES).arrayBuffer(),
  )
  const jpeg = head[0] === 0xff && head[1] === 0xd8
  const png = PNG_SIGNATURE.every((byte, i) => head[i] === byte)
  if (jpeg || png) return true
  try {
    const bitmap = await createImageBitmap(blob)
    bitmap.close()
    return true
  } catch {
    return false
  }
}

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
