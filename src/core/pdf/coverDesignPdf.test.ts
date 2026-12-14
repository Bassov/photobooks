import { describe, expect, it } from 'vitest'
import { defaultCover } from '../cover'
import { type CoverDesign, coverFront, fitSpine } from '../coverDesign'
import { INK, stampOn } from '../coverTone'
import { coverGeometry } from '../print/coverGeometry'
import { genericPrintProfile } from '../print/genericProfile'
import type { Cover } from '../schema'
import { makeBook, makeSpread } from '../testing/fixtures'
import {
  balancedLines,
  COVER_KIT_PX,
  designedCover,
  designedTitleNeed,
} from './coverDesignPdf'
import type { TextFont, TextMetrics } from './textLayout'

/** Every glyph half an em wide; ascent 0.8, descent 0.2 of the size. */
const metrics: TextMetrics = {
  width: (text, font) => 0.5 * font.sizeMm * Array.from(text).length,
  ascent: (font) => 0.8 * font.sizeMm,
  descent: (font) => 0.2 * font.sizeMm,
}

const FACE = { family: 'Lora Variable', oblique: true } as const

/** A5 Generic, 20 pages: front board at (175, 15) 148 × 210, wrap 15, spine 12. */
function a5(design: CoverDesign, cover: Partial<Cover> = {}) {
  const book = makeBook({
    settings: { trim: { widthMm: 148, heightMm: 210 } },
    spreads: Array.from({ length: 11 }, (_, index) =>
      makeSpread({ id: `s${String(index)}`, frames: [] }),
    ),
    cover: { ...defaultCover('Summer'), ...cover },
  })
  return {
    design,
    cover: book.cover,
    geometry: coverGeometry(genericPrintProfile(), book),
    metrics,
    face: FACE,
  }
}

describe('balancedLines', () => {
  const measure = (text: string) => text.length

  it('keeps one line when it fits and the greedy count when it does not', () => {
    expect(balancedLines(measure, 'aaa bbb', 10)).toEqual(['aaa bbb'])
    // Greedy at 12: "aaaa bbbb cc" / "dd"; balanced: two even lines.
    expect(balancedLines(measure, 'aaaa bbbb cc dd', 12)).toEqual([
      'aaaa bbbb',
      'cc dd',
    ])
  })
})

describe('designedCover', () => {
  it('grows the photo design over the wrap and the bleed on the open edges only', () => {
    const { photo, bands } = designedCover(
      { ...a5('photo'), photoRatio: 4 / 3 },
      3,
    )
    expect(photo).toEqual({
      box: { x: 175, y: 15, width: 148, height: 210 },
      wrapped: { x: 175, y: 0, width: 163, height: 240 },
      clip: { x: 175, y: -3, width: 166, height: 246 },
    })
    expect(bands).toEqual([])
  })

  it('places the band on the front and the back, each grown on its outer side', () => {
    const { photo, bands } = designedCover({ ...a5('band'), photoRatio: 1 }, 0)
    expect(photo?.clip.y).toBe(0)
    expect(photo?.clip.height).toBeCloseTo(15 + 0.78 * 210, 9)
    const [front, back] = bands
    expect(front?.box.y).toBeCloseTo(15 + 0.78 * 210, 9)
    expect(front?.clip).toEqual({
      x: 175,
      y: front?.box.y,
      width: 163,
      height: (front?.box.height ?? 0) + 15,
    })
    expect(back?.clip.x).toBe(0)
    expect(back?.clip.width).toBe(163)
  })

  it('leaves a cloth plate where coverFront puts it, and no photo with none', () => {
    const input = { ...a5('cloth-photo'), photoRatio: 3 / 2 }
    const { photo } = designedCover(input, 3)
    const plate = coverFront('cloth-photo', {
      title: 'Summer',
      aspect: 148 / 210,
      photoRatio: 3 / 2,
    }).photo
    expect(photo?.clip).toEqual(photo?.box)
    expect(photo?.box.x).toBeCloseTo(175 + (plate?.x ?? 0) * 148, 9)
    expect(designedCover(a5('cloth-photo'), 3).photo).toBeUndefined()
    expect(designedCover({ ...a5('type'), photoRatio: 1 }, 3).photo).toBe(
      undefined,
    )
  })

  it('sets the title in the book face at the design size, inked by titleInk', () => {
    const { title } = designedCover(
      a5('photo', { front: { text: 'Summer by the sea' } }),
      0,
    )
    const set = coverFront('photo', {
      title: 'Summer by the sea',
      aspect: 148 / 210,
    }).title
    const font: TextFont = {
      family: 'Lora Variable',
      weight: 600,
      sizeMm: set.size * 148,
    }
    expect(title?.font).toEqual(font)
    expect(title?.oblique).toBe(true)
    expect(title?.tracking).toBeCloseTo(0.16 * font.sizeMm, 9)
    expect(title?.lines.map((line) => line.text)).toEqual(['SUMMER BY THE SEA'])
    // No photo painted: ink, as the kit's bare front.
    expect(title?.color).toBe(INK)
    const line = 1.25 * font.sizeMm
    expect(title?.lines[0]?.baseline).toBeCloseTo(
      (title?.box.y ?? 0) + (line - font.sizeMm) / 2 + 0.8 * font.sizeMm,
      9,
    )
  })

  it('centres the cloth-photo title and stamps it on the cloth', () => {
    const cloth = '#1f5a73'
    const { title } = designedCover(
      a5('cloth-photo', {
        front: { text: 'Lake' },
        style: { ...defaultCover('').style, backFill: cloth },
      }),
      0,
    )
    const [line] = title?.lines ?? []
    const width =
      0.5 * (title?.font.sizeMm ?? 0) * 4 + 4 * (title?.tracking ?? 0)
    expect((line?.x ?? 0) + width / 2).toBeCloseTo(
      (title?.box.x ?? 0) + (title?.box.width ?? 0) / 2,
      9,
    )
    expect(title?.color).toBe(stampOn(cloth))
  })

  it('takes the type design’s lines from setTitle and sets nothing for a blank title', () => {
    const { title } = designedCover(
      a5('type', { front: { text: 'A long summer by the sea' } }),
      0,
    )
    const set = coverFront('type', {
      title: 'A long summer by the sea',
      aspect: 148 / 210,
    }).title
    expect(title?.lines.map((line) => line.text)).toEqual(set.lines)
    expect(designedCover(a5('type', { front: { text: '  ' } }), 0).title).toBe(
      undefined,
    )
  })

  it('sets the spine by fitSpine in the kit’s px, stamped on the cloth', () => {
    const long = 'A very long spine title '.repeat(12).trim()
    const input = a5('band', {
      spine: { text: long },
      style: { ...defaultCover('').style, backFill: '#eee6df' },
    })
    const { spine } = designedCover(input, 0)
    const px = COVER_KIT_PX / 308
    const fit = fitSpine(
      long,
      { spine: 12 * px, face: 148 * px, height: 210 * px },
      (text, size) => 0.5 * size * Array.from(text).length,
    )
    expect(spine?.text).toBe(fit.text)
    expect(spine?.font.sizeMm).toBeCloseTo(fit.size / px, 9)
    expect(spine?.font.weight).toBe(400)
    expect(spine?.color).toBe(stampOn('#eee6df'))
    // The run held inside 90 % of the spine's length.
    expect(
      0.5 * (spine?.font.sizeMm ?? NaN) * Array.from(spine?.text ?? '').length,
    ).toBeLessThanOrEqual(0.9 * 210 + 1e-9)
    expect(designedCover(a5('band', { spine: { text: '' } }), 0).spine).toBe(
      undefined,
    )
  })
})

describe('designedTitleNeed', () => {
  it('embeds the title as set: upper case for photo, as typed for the others', () => {
    const cover = defaultCover('Lake')
    const lake = { ...cover, front: { text: 'Lake' } }
    expect(designedTitleNeed('photo', lake, 0.7)).toEqual({
      weight: 600,
      text: 'LAKE',
    })
    expect(designedTitleNeed('type', lake, 0.7)).toEqual({
      weight: 800,
      text: 'Lake',
    })
  })
})
