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
  try {
    return readOrientation(bytes)
  } catch {
    // A truncated file or segment: a read past its end throws a RangeError.
    return undefined
  }
}

function readOrientation(bytes: Uint8Array): number | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint16(0) !== 0xffd8) return undefined
  // Marker segments up to the image data (SOS); EXIF comes before it.
  for (let at = 2; bytes[at] === 0xff && bytes[at + 1] !== 0xda;) {
    const length = view.getUint16(at + 2)
    const body = at + 4
    if (bytes[at + 1] === 0xe1 && isExif(bytes, body)) {
      // Cut to the segment (and to the bytes there are): a read past it throws.
      const block = bytes.subarray(
        body + EXIF_SIGNATURE.length,
        at + 2 + length,
      )
      return tiffOrientation(
        new DataView(block.buffer, block.byteOffset, block.byteLength),
      )
    }
    at += 2 + length
  }
  return undefined
}

function isExif(bytes: Uint8Array, at: number): boolean {
  return EXIF_SIGNATURE.every((byte, index) => bytes[at + index] === byte)
}

/** Orientation in IFD0 of a TIFF block (`view` spans just the block). */
function tiffOrientation(view: DataView): number | undefined {
  const order = view.getUint16(0)
  if (order !== 0x4d4d && order !== 0x4949) return undefined
  const little = order === 0x4949
  const ifd = view.getUint32(4, little)
  const count = view.getUint16(ifd, little)
  for (let index = 0; index < count; index += 1) {
    const entry = ifd + 2 + index * 12
    if (view.getUint16(entry, little) !== ORIENTATION_TAG) continue
    if (view.getUint16(entry + 2, little) !== SHORT) return undefined
    const value = view.getUint16(entry + 8, little)
    return value >= 1 && value <= 8 ? value : undefined
  }
  return undefined
}
