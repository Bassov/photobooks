import { describe, expect, it } from 'vitest'
import { HEIC_UNSUPPORTED_MESSAGE } from '../photo/heic'
import { unopenableHeic } from './heicHeadCheck'

/** A 20-byte `ftyp heic` box. */
const box = () => {
  const bytes = new Uint8Array(20)
  bytes.set([0, 0, 0, 20, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63])
  return bytes
}
const heic = (name: string, body: BlobPart = box()) =>
  new File([body], name, { type: 'image/heic' })

describe('unopenableHeic', () => {
  it('names each HEIC whose head is a HEIC box, in the import order, with its HEIC reason', async () => {
    const entries = [
      { assetId: 'a', file: heic('a.heic') },
      {
        assetId: 'j',
        file: new File([box()], 'j.jpg', { type: 'image/jpeg' }),
      },
      {
        assetId: 'r',
        file: heic('renamed.heic', new Uint8Array([0xff, 0xd8])),
      },
      { assetId: 'b', file: heic('b.HEIF') },
    ]
    const found = await unopenableHeic(entries)
    expect([...found.keys()]).toEqual(['a', 'b'])
    expect(found.get('b')).toEqual(
      expect.objectContaining({
        name: 'b.HEIF',
        message: HEIC_UNSUPPORTED_MESSAGE,
        reason: 'heic',
        assetId: 'b',
      }),
    )
  })

  it('leaves a HEIC whose head cannot be read to its decode', async () => {
    const file = heic('gone.heic')
    const head = new Blob([box()])
    head.arrayBuffer = () =>
      Promise.reject(new DOMException('gone', 'NotFoundError'))
    file.slice = () => head
    expect((await unopenableHeic([{ assetId: 'g', file }])).size).toBe(0)
  })

  it('reads nothing for an import without HEIC', async () => {
    expect((await unopenableHeic([])).size).toBe(0)
  })
})
