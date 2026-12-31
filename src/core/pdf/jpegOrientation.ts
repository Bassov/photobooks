const EXIF_SIGNATURE = [0x45, 0x78, 0x69, 0x66, 0, 0] // "Exif\0\0"
const ORIENTATION_TAG = 0x0112
const SHORT = 3

/**
 * The EXIF orientation (1–8) a JPEG's own bytes carry in IFD0 of their APP1
 * segment; undefined without one. A PDF viewer ignores it, so the painter
 * turns the raw JPEG by it: the photo prints as the editor shows it, whatever
 * the asset record knows (the folder read writes the turn into session meta
 * only).
 */
export function jpegExifOrientation(bytes: Uint8Array): number | undefined {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // Marker segments up to the image data (SOS) or the end (EOI).
  for (let at = 2; at + 4 <= bytes.length && bytes[at] === 0xff;) {
    const marker = bytes[at + 1]
    const end = at + 2 + view.getUint16(at + 2)
    if (marker === 0xda || marker === 0xd9 || end > bytes.length) break
    if (marker === 0xe1 && hasExifSignature(bytes, at + 4)) {
      return tiffOrientation(view, at + 4 + EXIF_SIGNATURE.length, end)
    }
    at = Math.max(end, at + 4)
  }
  return undefined
}

function hasExifSignature(bytes: Uint8Array, at: number): boolean {
  return EXIF_SIGNATURE.every((byte, index) => bytes[at + index] === byte)
}

/** Orientation in IFD0 of the TIFF block at `tiff` (inside the segment ending at `end`). */
function tiffOrientation(
  view: DataView,
  tiff: number,
  end: number,
): number | undefined {
  if (tiff + 8 > end) return undefined
  const order = view.getUint16(tiff)
  if (order !== 0x4d4d && order !== 0x4949) return undefined
  const little = order === 0x4949
  const ifd = tiff + view.getUint32(tiff + 4, little)
  if (ifd + 2 > end) return undefined
  const count = view.getUint16(ifd, little)
  for (let index = 0; index < count; index += 1) {
    const entry = ifd + 2 + index * 12
    if (entry + 12 > end) return undefined
    if (view.getUint16(entry, little) !== ORIENTATION_TAG) continue
    if (view.getUint16(entry + 2, little) !== SHORT) return undefined
    const value = view.getUint16(entry + 8, little)
    return value >= 1 && value <= 8 ? value : undefined
  }
  return undefined
}
