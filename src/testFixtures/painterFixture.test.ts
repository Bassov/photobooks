import { inflateSync } from 'node:zlib'
import { afterEach, describe, expect, it } from 'vitest'
import { PAINTER_ASSET_IDS } from '../core/testing/painterFixture'
import { getBookStoreSnapshot, resetBookStore } from '../editor/bookStore'
import {
  getPrintProfiles,
  kitSampleProfile,
  resetPrintProfilesForTests,
} from '../editor/printProfilesStore'
import {
  getSiteSettings,
  resetSiteSettingsForTests,
} from '../editor/siteSettingsStore'
import {
  assetSourceCovers,
  getAssetSource,
  resetAssetSources,
} from '../photo/assetSources'
import { resolveTextItems } from '../core'
import {
  loadPainterFixture,
  PAINTER_CAPTION_SPREAD_ID,
  PAINTER_DESIGNED,
} from './loadPainterFixture'
import { painterSourceFile } from './painterSourceFile'

afterEach(() => {
  resetAssetSources()
  resetBookStore()
  resetPrintProfilesForTests()
  resetSiteSettingsForTests()
})

interface PngChunk {
  type: string
  data: Uint8Array
  crc: number
  crcOk: boolean
}

function crc32(data: Uint8Array): number {
  let c = 0xffffffff
  for (const byte of data) {
    c ^= byte
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
  }
  return (c ^ 0xffffffff) >>> 0
}

function readChunks(bytes: Uint8Array): PngChunk[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const chunks: PngChunk[] = []
  let offset = 8
  while (offset < bytes.length) {
    const length = view.getUint32(offset)
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    const crc = view.getUint32(offset + 8 + length)
    const crcOk = crc === crc32(bytes.subarray(offset + 4, offset + 8 + length))
    chunks.push({ type, data, crc, crcOk })
    offset += 12 + length
  }
  expect(offset).toBe(bytes.length)
  return chunks
}

async function decode(assetId: string) {
  const file = painterSourceFile(assetId)
  const bytes = new Uint8Array(await file.arrayBuffer())
  const chunks = readChunks(bytes)
  const [head, idat, end] = chunks
  if (head === undefined || idat === undefined || end === undefined) {
    throw new Error('expected IHDR, IDAT and IEND chunks')
  }
  const ihdr = new DataView(
    head.data.buffer,
    head.data.byteOffset,
    head.data.byteLength,
  )
  const pixels = inflateSync(idat.data)
  return { file, bytes, chunks, head, end, ihdr, pixels }
}

describe('painterSourceFile', () => {
  it('builds a well-formed 2x2 RGB png named after the asset', async () => {
    const { file, bytes, chunks, head, end, ihdr, pixels } =
      await decode('painter-a')

    expect(file.name).toBe('painter-a.png')
    expect(file.type).toBe('image/png')
    expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
    expect(chunks.map((c) => c.type)).toEqual(['IHDR', 'IDAT', 'IEND'])
    expect(chunks.every((c) => c.crcOk)).toBe(true)
    expect(end.data.length).toBe(0)
    expect(head.data.length).toBe(13)
    expect(ihdr.getUint32(0)).toBe(2)
    expect(ihdr.getUint32(4)).toBe(2)
    expect([...head.data.subarray(8)]).toEqual([8, 2, 0, 0, 0])
    expect(pixels.length).toBe(2 * (1 + 2 * 3))
  })

  it('fills every pixel with the asset color', async () => {
    const expected: Record<string, number[]> = {
      'painter-a': [0x6b, 0x8f, 0x71],
      'painter-b': [0xc4, 0xa5, 0x74],
      'painter-c': [0x8a, 0x9a, 0x84],
      'painter-d': [0xd0, 0x7a, 0x5a],
      unknown: [0x88, 0x88, 0x88],
    }
    for (const [id, rgb] of Object.entries(expected)) {
      const { pixels } = await decode(id)
      for (let row = 0; row < 2; row += 1) {
        expect(pixels[row * 7]).toBe(0)
        for (let x = 0; x < 2; x += 1) {
          const at = row * 7 + 1 + x * 3
          expect([...pixels.subarray(at, at + 3)]).toEqual(rgb)
        }
      }
    }
  })
})

describe('loadPainterFixture', () => {
  it('loads the painter book and retains a covering png per asset', () => {
    loadPainterFixture()

    const snap = getBookStoreSnapshot()
    expect(snap.book.id).toBe('painter-fixture')
    expect(snap.importRunning).toBe(false)
    expect(snap.importExpectedCount).toBe(0)
    for (const assetId of PAINTER_ASSET_IDS) {
      expect(getAssetSource(assetId)?.type).toBe('image/png')
      expect(getAssetSource(assetId)?.name).toBe(`${assetId}.png`)
      expect(assetSourceCovers(assetId)).toBe(true)
    }
    expect(snap.book.defaultParentId).toBeUndefined()
  })

  it('makes Master A the book default with parent=a only', () => {
    loadPainterFixture('?fixture=painter&parent=a')
    expect(getBookStoreSnapshot().book.defaultParentId).toBe('painter-parent-a')

    loadPainterFixture('?fixture=painter&parent=b')
    expect(getBookStoreSnapshot().book.defaultParentId).toBeUndefined()
  })

  it('has the first n spreads override the Master A logo with overrides=n', () => {
    loadPainterFixture('?fixture=painter&parent=a&overrides=10')
    const copies = getBookStoreSnapshot().book.spreads.map(
      (spread) => spread.parentOverrides?.frames?.[0]?.overridesId,
    )
    expect(copies.slice(0, 10)).toEqual(
      Array.from({ length: 10 }, () => 'painter-parent-logo'),
    )
    expect(copies.slice(10).every((id) => id === undefined)).toBe(true)
  })

  it('gives Master A a horizontal and a vertical guide with guides=a only', () => {
    const guidesOf = () =>
      getBookStoreSnapshot().book.parents?.map((parent) => parent.guides)
    loadPainterFixture('?fixture=painter&parent=a&guides=a')
    expect(guidesOf()).toEqual([
      [
        {
          id: 'painter-parent-guide-h',
          orientation: 'horizontal',
          offsetMm: 150,
        },
        {
          id: 'painter-parent-guide-v',
          orientation: 'vertical',
          offsetMm: 420,
        },
      ],
      [],
    ])
    expect(getBookStoreSnapshot().book.defaultParentId).toBe('painter-parent-a')

    loadPainterFixture('?fixture=painter&guides=b')
    expect(guidesOf()).toEqual([[], []])
  })

  it('puts n live captions on spread 2, each anchored to its photo, with captions=n', () => {
    const captions = () => {
      const { book } = getBookStoreSnapshot()
      const spread = book.spreads.find(
        (item) => item.id === PAINTER_CAPTION_SPREAD_ID,
      )
      return spread === undefined
        ? []
        : resolveTextItems(book, spread).map((item) => [
            item.anchorFrameId,
            item.text,
          ])
    }
    loadPainterFixture('?fixture=painter&captions=4')
    const imageIds = getBookStoreSnapshot()
      .book.spreads[1]?.frames.filter((frame) => frame.kind !== 'text')
      .map((frame) => frame.id)
    expect(captions()).toEqual(
      PAINTER_ASSET_IDS.map((assetId, index) => [
        imageIds?.[index],
        `Photo ${assetId} · ${String(10 + index)} Jul 2025`,
      ]),
    )

    loadPainterFixture('?fixture=painter&captions=2')
    expect(captions()).toHaveLength(2)

    loadPainterFixture('?fixture=painter')
    expect(captions()).toEqual([])
    expect(
      getBookStoreSnapshot().book.assets['painter-a']?.meta,
    ).toBeUndefined()
  })

  it('records an n × 3n/4 px source on every painter asset with px=n only', () => {
    const sizes = () =>
      PAINTER_ASSET_IDS.map((id) => {
        const asset = getBookStoreSnapshot().book.assets[id]
        return [asset?.widthPx, asset?.heightPx]
      })
    loadPainterFixture('?fixture=painter&px=4001')
    expect(sizes()).toEqual(PAINTER_ASSET_IDS.map(() => [4001, 3001]))
    for (const query of ['', '&px=0', '&px=-5', '&px=x']) {
      loadPainterFixture(`?fixture=painter${query}`)
      expect(sizes()).toEqual(
        PAINTER_ASSET_IDS.map(() => [undefined, undefined]),
      )
    }
  })

  it('designs spread 2 (White mat, Hairline, a 4° turn, a Title and a Body over the last frame) with designed=1 only', () => {
    const spread2 = () => {
      const spread = getBookStoreSnapshot().book.spreads[1]
      if (spread === undefined) throw new Error('no spread 2')
      return spread
    }
    loadPainterFixture('?fixture=painter&designed=1')
    const { frames } = spread2()
    expect(spread2().id).toBe(PAINTER_DESIGNED.spreadId)
    expect(
      frames.map((f) => [f.kind, f.frameStyleId, f.rotationDeg, f.styleId]),
    ).toEqual([
      [undefined, 'white-mat', undefined, undefined],
      [undefined, 'hairline', undefined, undefined],
      [undefined, undefined, 4, undefined],
      [undefined, undefined, undefined, undefined],
      ['text', undefined, undefined, 'title'],
      ['text', undefined, undefined, 'body'],
    ])
    expect(getBookStoreSnapshot().book.frameStyles).toMatchObject({
      'white-mat': { matMm: 3, matColor: '#ffffff' },
      hairline: { strokeMm: 0.3, strokeColor: '#1c1b1a' },
    })
    const last = frames[3]?.rect
    const [title, body] = frames.slice(4)
    expect(title?.id).toBe(PAINTER_DESIGNED.titleId)
    expect(body?.id).toBe(PAINTER_DESIGNED.bodyId)
    expect(title?.content).toMatchObject({ text: 'By the water' })
    expect(JSON.stringify(body?.content).length).toBeGreaterThan(400)
    expect(title?.rect).toEqual({
      x: (last?.x ?? 0) + 6,
      y: (last?.y ?? 0) + 6,
      width: (last?.width ?? 0) - 12,
      height: 14,
    })
    expect(body?.rect).toEqual({
      x: (last?.x ?? 0) + 6,
      y: (last?.y ?? 0) + (last?.height ?? 0) - 30,
      width: (last?.width ?? 0) - 12,
      height: 24,
    })

    for (const query of ['', '&designed=0']) {
      loadPainterFixture(`?fixture=painter${query}`)
      expect(spread2().frames).toHaveLength(4)
      expect(
        spread2().frames.map((f) => [f.frameStyleId, f.rotationDeg]),
      ).toEqual(Array.from({ length: 4 }, () => [undefined, undefined]))
    }
  })

  it('keeps the first n spreads with spreads=n only', () => {
    loadPainterFixture('?fixture=painter&spreads=5')
    const { spreads } = getBookStoreSnapshot().book
    expect(spreads.map((spread) => spread.id)).toEqual(
      Array.from({ length: 5 }, (_, i) => `painter-spread-${String(i)}`),
    )
    for (const query of ['', '&spreads=0', '&spreads=x']) {
      loadPainterFixture(`?fixture=painter${query}`)
      expect(getBookStoreSnapshot().book.spreads).toHaveLength(40)
    }
  })

  it('adds the kit sample print profile with printProfiles=kit only', () => {
    loadPainterFixture('?fixture=painter')
    expect(getPrintProfiles()).toEqual([])
    loadPainterFixture('?fixture=painter&printProfiles=kit')
    expect(getPrintProfiles()).toEqual([kitSampleProfile()])
  })

  it('seeds the site settings from siteSettings=<JSON>', () => {
    loadPainterFixture('?fixture=painter')
    expect(getSiteSettings()).toEqual({})
    loadPainterFixture(
      `?fixture=painter&siteSettings=${encodeURIComponent('{"author":"Ann"}')}`,
    )
    expect(getSiteSettings()).toEqual({ author: 'Ann' })
  })
})
