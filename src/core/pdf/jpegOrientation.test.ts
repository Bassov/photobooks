import { describe, expect, it } from 'vitest'
import { jpegExifOrientation } from './jpegOrientation'

const SOI = [0xff, 0xd8]
const EOI = [0xff, 0xd9]

function segment(marker: number, payload: readonly number[]): number[] {
  const length = payload.length + 2
  return [0xff, marker, length >> 8, length & 0xff, ...payload]
}

/** IFD0 with the given 12-byte entries (`count` of them declared), in the byte order `little` picks. */
function tiff(
  entries: readonly number[][],
  little = false,
  count = entries.length,
): number[] {
  const u16 = (value: number) =>
    little ? [value & 0xff, value >> 8] : [value >> 8, value & 0xff]
  const head = little
    ? [0x49, 0x49, 0x2a, 0, 8, 0, 0, 0]
    : [0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8]
  return [...head, ...u16(count), ...entries.flat(), 0, 0, 0, 0]
}

function entry(tag: number, type: number, value: number, little = false) {
  const u16 = (v: number) => (little ? [v & 0xff, v >> 8] : [v >> 8, v & 0xff])
  const one = little ? [1, 0, 0, 0] : [0, 0, 0, 1]
  return [...u16(tag), ...u16(type), ...one, ...u16(value), 0, 0]
}

const EXIF = [0x45, 0x78, 0x69, 0x66, 0, 0]

function jpeg(...segments: number[][]): Uint8Array {
  return new Uint8Array([...SOI, ...segments.flat(), ...EOI])
}

describe('jpegExifOrientation', () => {
  it('reads orientation 6 from a big-endian APP1', () => {
    const bytes = jpeg(segment(0xe1, [...EXIF, ...tiff([entry(0x0112, 3, 6)])]))
    expect(jpegExifOrientation(bytes)).toBe(6)
  })

  it('reads it little-endian, past other tags and segments', () => {
    const bytes = jpeg(
      segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0]),
      segment(0xe1, [
        ...EXIF,
        ...tiff([entry(0x010f, 3, 1, true), entry(0x0112, 3, 8, true)], true),
      ]),
    )
    expect(jpegExifOrientation(bytes)).toBe(8)
  })

  it('gives undefined without EXIF, out of range, or not a JPEG', () => {
    expect(jpegExifOrientation(jpeg(segment(0xfe, [0x61])))).toBeUndefined()
    expect(
      jpegExifOrientation(
        jpeg(segment(0xe1, [...EXIF, ...tiff([entry(0x0112, 3, 9)])])),
      ),
    ).toBeUndefined()
    expect(
      jpegExifOrientation(
        jpeg(segment(0xe1, [...EXIF, ...tiff([entry(0x0112, 4, 6)])])),
      ),
    ).toBeUndefined()
    // XMP in APP1 is not EXIF
    expect(
      jpegExifOrientation(jpeg(segment(0xe1, [0x68, 0x74, 0x74, 0x70]))),
    ).toBeUndefined()
    expect(jpegExifOrientation(new Uint8Array([0x89, 0x50]))).toBeUndefined()
  })

  it('reads only an APP1 that starts with the whole EXIF signature, before the image data', () => {
    const turn = tiff([entry(0x0112, 3, 6)])
    const read = (...segments: number[][]) =>
      jpegExifOrientation(jpeg(...segments))
    expect(read(segment(0xe1, [0x45, 0x78, 0x69, 0x67, 0, 0, ...turn]))).toBe(
      undefined,
    )
    expect(read(segment(0xe2, [...EXIF, ...turn]))).toBeUndefined()
    expect(
      read(segment(0xda, [1, 2, 3]), segment(0xe1, [...EXIF, ...turn])),
    ).toBeUndefined()
  })

  it('gives undefined for a bad byte order, an undeclared entry, or orientation 0', () => {
    const exif = (block: number[]) =>
      jpegExifOrientation(jpeg(segment(0xe1, [...EXIF, ...block])))
    expect(exif([0x58, 0x58, ...tiff([entry(0x0112, 3, 6)]).slice(2)])).toBe(
      undefined,
    )
    expect(
      exif(tiff([entry(0x010f, 3, 1), entry(0x0112, 3, 6)], false, 1)),
    ).toBeUndefined()
    expect(exif(tiff([entry(0x0112, 3, 0)]))).toBeUndefined()
    expect(exif(tiff([entry(0x0112, 3, 1)]))).toBe(1)
  })

  it('stops at a truncated segment without reading past the bytes', () => {
    const whole = jpeg(segment(0xe1, [...EXIF, ...tiff([entry(0x0112, 3, 6)])]))
    expect(jpegExifOrientation(whole.subarray(0, 20))).toBeUndefined()
  })
})
