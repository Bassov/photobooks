import assert from 'node:assert/strict'
import { describe, expect, it, vi } from 'vitest'
import { bookSchema, CURRENT_SCHEMA_VERSION, defaultCoverStyle } from './index'
import { makeBook, makeBookWithAsset } from './testing/fixtures'

const FULL_META_ASSET = {
  sourceRootId: 'root-1',
  relativePath: 'vacation/IMG_001.jpg',
  byteSize: 1024,
  mtimeMs: 1_700_000_000_000,
  contentHash:
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  widthPx: 4000,
  heightPx: 3000,
  orientation: 1,
  capturedAt: '2024-06-01T12:00:00Z',
  colorSpace: 'sRGB',
  iccProfileName: 'sRGB IEC61966-2.1',
  mime: 'image/jpeg',
  meta: {
    title: 'Sunset',
    caption: 'On the pier',
    keywords: ['summer', 'beach'],
    camera: 'Canon EOS R5',
    lens: 'RF 24-70',
    gps: { lat: 37.77, lon: -122.42 },
  },
}

describe('bookSchema', () => {
  it('parses a minimal valid book', () => {
    const result = bookSchema.safeParse(makeBook())
    expect(result.success).toBe(true)
    assert.equal(result.success, true)
    expect(result.data.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    expect(result.data.title).toBeUndefined()
  })

  it('parses a book with placed asset and crop', () => {
    const result = bookSchema.safeParse(makeBookWithAsset())
    expect(result.success).toBe(true)
  })

  it('retains a non-empty book title', () => {
    const result = bookSchema.safeParse(makeBook({ title: 'Summer' }))
    expect(result.success).toBe(true)
    assert.equal(result.success, true)
    expect(result.data.title).toBe('Summer')
  })

  it('parses a full metadata asset record', () => {
    const result = bookSchema.safeParse(
      makeBook({
        assets: { a: FULL_META_ASSET },
        gallery: ['a'],
      }),
    )
    expect(result.success).toBe(true)
    assert.equal(result.success, true)
    expect(result.data.assets.a).toEqual(FULL_META_ASSET)
  })

  it.each([
    ['fit', true],
    ['fill', true],
    ['cover', false],
  ])('frame fit %s parses: %s', (fit, ok) => {
    const book = makeBookWithAsset()
    const spread = book.spreads[0]
    const frame = spread?.frames[0]
    assert(
      frame !== undefined && spread !== undefined,
      'expected fixture frame',
    )
    const next = {
      ...book,
      spreads: [{ ...spread, frames: [{ ...frame, fit }] }],
    }
    expect(bookSchema.safeParse(next).success).toBe(ok)
  })

  it('rejects crop zoom below 1', () => {
    const book = makeBookWithAsset()
    const spread = book.spreads[0]
    const frame = spread?.frames[0]
    assert(
      frame !== undefined && spread !== undefined,
      'expected fixture frame',
    )
    const invalid = {
      ...book,
      spreads: [
        {
          ...spread,
          frames: [
            { ...frame, crop: { zoom: 0.5, center: { x: 0.5, y: 0.5 } } },
          ],
        },
      ],
    }
    expect(bookSchema.safeParse(invalid).success).toBe(false)
  })

  it.each([
    [{ orientation: 0 }],
    [{ orientation: 9 }],
    [{ orientation: 1.5 }],
    [{ widthPx: 0 }],
    [{ heightPx: -1 }],
    [{ capturedAt: '' }],
    [{ colorSpace: '' }],
    [{ iccProfileName: '' }],
    [{ mime: '' }],
    [{ meta: { title: '' } }],
    [{ meta: { caption: '' } }],
    [{ meta: { camera: '' } }],
    [{ meta: { lens: '' } }],
    [{ meta: { keywords: [''] } }],
    [{ meta: { gps: { lat: Number.NaN, lon: 0 } } }],
    [{ meta: { gps: { lat: 0, lon: Number.POSITIVE_INFINITY } } }],
  ])('rejects malformed metadata field %j', (asset) => {
    expect(
      bookSchema.safeParse(
        makeBook({
          assets: { a: asset },
          gallery: ['a'],
        }),
      ).success,
    ).toBe(false)
  })

  it.each([1, 2, 3, 4, 5, 6, 7, 8])(
    'accepts EXIF orientation %i',
    (orientation) => {
      expect(
        bookSchema.safeParse(
          makeBook({
            assets: { a: { orientation } },
            gallery: ['a'],
          }),
        ).success,
      ).toBe(true)
    },
  )

  it('rejects duplicate gallery ids with message and path', () => {
    const result = bookSchema.safeParse(
      makeBook({
        assets: { a: {} },
        gallery: ['a', 'a'],
      }),
    )
    expect(result.success).toBe(false)
    assert.equal(result.success, false)
    const issue = result.error.issues.find(
      (entry) => entry.message === 'Gallery ids must be unique',
    )
    expect(issue).toMatchObject({
      code: 'custom',
      message: 'Gallery ids must be unique',
      path: ['gallery', 1],
    })
  })
  describe('cover and endpapers', () => {
    const crop = { zoom: 2, center: { x: 0.25, y: 0.75 } }
    const badCrop = { zoom: 0.5, center: { x: 0, y: 0 } }
    const populated = () => ({
      cover: {
        front: { assetId: 'a', crop, text: 'Front' },
        spine: { text: 'Spine' },
        back: { assetId: 'b', text: '' },
        style: defaultCoverStyle(),
      },
      endpapers: {
        front: { assetId: 'a', crop },
        back: {},
      },
    })
    const omit = (value: object, key: string) =>
      Object.fromEntries(Object.entries(value).filter(([k]) => k !== key))
    const parse = (patch: Record<string, unknown>) =>
      bookSchema.safeParse({
        ...makeBook({ assets: { a: {}, b: {} }, gallery: ['a', 'b'] }),
        ...patch,
      })

    it('retains populated cover panels and endpapers', () => {
      const value = populated()
      const result = parse(value)
      assert.equal(result.success, true)
      expect(result.data.cover).toEqual(value.cover)
      expect(result.data.endpapers).toEqual(value.endpapers)
    })

    it('keeps a person’s title font file and the added fonts; absent stays absent', () => {
      const own = { name: 'Lato', file: 'Lato-Regular.ttf' }
      const value = populated()
      const cover = {
        ...value.cover,
        style: { ...value.cover.style, titleFontFile: own },
        fonts: [own, { name: 'Source Sans 3', file: 'SourceSans3.OTF' }],
      }
      const kept = parse({ ...value, cover })
      assert.equal(kept.success, true)
      expect(kept.data.cover).toEqual(cover)

      const plain = parse(populated())
      assert.equal(plain.success, true)
      expect(plain.data.cover).not.toHaveProperty('fonts')
      expect(plain.data.cover.style).not.toHaveProperty('titleFontFile')
    })

    it.each([
      ['a path', { name: 'Lato', file: 'fonts/Lato.ttf' }],
      ['a Windows path', { name: 'Lato', file: '..\\Lato.ttf' }],
      ['another kind of file', { name: 'Book', file: 'book.json' }],
      ['no file name', { name: 'Lato', file: '.ttf' }],
      ['no name', { name: '', file: 'Lato.ttf' }],
    ])('refuses a font file with %s', (_, own) => {
      const value = populated()
      const style = { ...value.cover.style, titleFontFile: own }
      expect(
        parse({ ...value, cover: { ...value.cover, style } }).success,
      ).toBe(false)
      const fonts = { ...value.cover, fonts: [own] }
      expect(parse({ ...value, cover: fonts }).success).toBe(false)
    })

    it('keeps each parse independent across repeated parses', () => {
      const bad = populated()
      bad.cover.front.crop = badCrop
      const outcomes = [populated(), bad, populated()].map(
        (patch) => parse(patch).success,
      )
      expect(outcomes).toEqual([true, false, true])
    })

    // Zod compiles each new object shape with `new Function` on first parse.
    const compilesOnParse = () => {
      const compile = vi.spyOn(globalThis, 'Function')
      try {
        expect(parse(populated()).success).toBe(true)
        return compile.mock.calls.length > 0
      } finally {
        compile.mockRestore()
      }
    }

    it('reuses the built shapes for the rest of the task', () => {
      parse(populated())
      expect(compilesOnParse()).toBe(false)
    })

    it('rebuilds the shapes in the next task', async () => {
      parse(populated())
      await Promise.resolve()
      expect(compilesOnParse()).toBe(true)
    })

    it('accepts panels and endpapers without photo', () => {
      expect(
        parse({
          cover: {
            front: { text: '' },
            spine: { text: '' },
            back: { text: '' },
            style: defaultCoverStyle(),
          },
          endpapers: { front: {}, back: {} },
        }).success,
      ).toBe(true)
    })

    it.each(['cover', 'endpapers'])('rejects a book without %s', (key) => {
      const rest = omit({ ...makeBook() }, key)
      expect(bookSchema.safeParse(rest).success).toBe(false)
    })

    it.each(['front', 'spine', 'back'])('rejects cover without %s', (panel) => {
      const cover = omit(populated().cover, panel)
      expect(parse({ cover }).success).toBe(false)
    })

    it.each(['front', 'back'])('rejects endpapers without %s', (side) => {
      const endpapers = omit(populated().endpapers, side)
      expect(parse({ endpapers }).success).toBe(false)
    })

    it.each(['front', 'spine', 'back'])(
      'rejects malformed cover %s panel',
      (panel) => {
        const bad = [
          { text: 1 },
          {},
          { text: '', assetId: '' },
          { text: '', crop: badCrop },
        ]
        for (const entry of bad) {
          const value = populated()
          expect(
            parse({ cover: { ...value.cover, [panel]: entry } }).success,
          ).toBe(false)
        }
      },
    )

    it.each(['front', 'back'])('rejects malformed %s endpaper', (side) => {
      const bad = [{ assetId: '' }, { crop: badCrop }]
      for (const entry of bad) {
        const value = populated()
        expect(
          parse({ endpapers: { ...value.endpapers, [side]: entry } }).success,
        ).toBe(false)
      }
    })

    it('rejects the previous schema version', () => {
      expect(parse({ schemaVersion: CURRENT_SCHEMA_VERSION - 1 }).success).toBe(
        false,
      )
    })
  })
})
