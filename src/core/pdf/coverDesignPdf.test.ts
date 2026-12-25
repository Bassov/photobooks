import { describe, expect, it } from 'vitest'
import { defaultCover } from '../cover'
import { type CoverDesign, coverFront, fitSpine } from '../coverDesign'
import { INK, mixHex, stampOn } from '../coverTone'
import { coverGeometry } from '../print/coverGeometry'
import { genericPrintProfile } from '../print/genericProfile'
import type { Cover } from '../schema'
import { makeBook, makeSpread } from '../testing/fixtures'
import {
  balancedLines,
  COVER_KIT_PX,
  designedCover,
  designedTextNeeds,
  designedTitleNeed,
  placeBox,
} from './coverDesignPdf'
import type { TextFont, TextMetrics } from './textLayout'

/** Every glyph half an em wide; ascent 0.8, descent 0.2 of the size. */
const metrics: TextMetrics = {
  width: (text, font) => 0.5 * font.sizeMm * Array.from(text).length,
  ascent: (font) => 0.8 * font.sizeMm,
  descent: (font) => 0.2 * font.sizeMm,
}

const FACE = { family: 'Lora Variable', oblique: true } as const
const A5 = { widthMm: 148, heightMm: 210 }
const tenth = (n: number) => Math.round(n * 10) / 10

/** A5 Generic, 20 pages: front board at (175, 15) 148 × 210, wrap 15, spine 12. */
function a5(
  design: CoverDesign,
  cover: Partial<Cover> = {},
  ratio?: number,
  trim = A5,
  spreads = 11,
) {
  const book = makeBook({
    settings: { trim },
    spreads: Array.from({ length: spreads }, (_, index) =>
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
    backFamily: 'Lora Variable' as const,
    photo: ratio === undefined ? undefined : { ratio, image: 'jpeg' },
  }
}

describe('balancedLines', () => {
  const measure = (text: string) => text.length

  it('keeps one line when it fits and evens the greedy count when it does not', () => {
    expect(balancedLines(measure, 'aaa bbb', 10)).toEqual(['aaa bbb'])
    // Greedy at 12: "aaaa bbbb cc" / "dd"; balanced: two even lines.
    expect(balancedLines(measure, 'aaaa bbbb cc dd', 12)).toEqual([
      'aaaa bbbb',
      'cc dd',
    ])
    expect(balancedLines(measure, 'aa bb\ncc dd ee', 8)).toEqual([
      'aa bb',
      'cc dd ee',
    ])
  })
})

describe('placeBox', () => {
  const board = { x: 10, y: 20, width: 100, height: 200 }

  it('grows a box only on the board edges it lies on, never the spine side', () => {
    expect(placeBox(board, { x: 0, y: 0, w: 1, h: 1 }, 'left', 5, 3)).toEqual({
      box: board,
      wrapped: { x: 5, y: 15, width: 105, height: 210 },
      clip: { x: 2, y: 12, width: 108, height: 216 },
    })
    // Inside the board on the left side: nothing grows.
    const inner = placeBox(
      board,
      { x: 0.5, y: 0.5, w: 0.5, h: 0.25 },
      'left',
      5,
      3,
    )
    expect(inner.clip).toEqual(inner.box)
    // The right edge is the spine side of a back board.
    expect(
      placeBox(board, { x: 0.5, y: 0.25, w: 0.5, h: 0.5 }, 'left', 5, 3).clip,
    ).toEqual({ x: 60, y: 70, width: 50, height: 100 })
  })
})

describe('designedCover', () => {
  it('grows the photo design over the wrap and the bleed on the open edges only', () => {
    const { photo, bands } = designedCover(a5('photo', {}, 4 / 3), 3)
    expect(photo).toEqual({
      box: { x: 175, y: 15, width: 148, height: 210 },
      wrapped: { x: 175, y: 0, width: 163, height: 240 },
      clip: { x: 175, y: -3, width: 166, height: 246 },
      image: 'jpeg',
    })
    expect(bands).toEqual([])
  })

  it('places the band on the front only, grown on its outer side: the back is the cloth', () => {
    const { photo, bands } = designedCover(a5('band', {}, 1), 0)
    expect(photo?.clip.y).toBe(0)
    expect(photo?.clip.height).toBeCloseTo(15 + 0.78 * 210, 9)
    expect(bands).toHaveLength(1)
    const [front] = bands
    expect(front?.box.y).toBeCloseTo(15 + 0.78 * 210, 9)
    expect(front?.clip).toEqual({
      x: 175,
      y: front?.box.y,
      width: 163,
      height: (front?.box.height ?? 0) + 15,
    })
  })

  it('puts the band’s yellow dot 11 % − 1 % of the width over the back’s foot, its middle across', () => {
    const { back } = designedCover(a5('band', { back: { text: '' } }), 0)
    // back board (15, 15) 148 × 210: 2.96 mm across, foot at 225 − (23.1 − 1.48)
    expect(back.dot.x).toBeCloseTo(15 + 74, 9)
    expect(back.dot.r).toBeCloseTo(1.48, 9)
    expect(back.dot.y + back.dot.r).toBeCloseTo(225 - (0.11 * 210 - 1.48), 9)
    expect(back.dot.color).toBe('#ffd400')
    expect(back.text).toBeUndefined()
  })

  it('stamps the other designs’ dot at 70 % on the cloth, 6 % of the width up', () => {
    const cloth = '#1d1d1f'
    const { back } = designedCover(
      a5('type', { style: { ...defaultCover('').style, backFill: cloth } }),
      0,
    )
    expect(back.dot.y + back.dot.r).toBeCloseTo(225 - 0.06 * 148, 9)
    expect(back.dot.color).toBe(mixHex(stampOn(cloth), cloth, 0.7))
  })

  it('sets the back text centred between 16 % and 84 %, its first line box 42 % down, in the stamp', () => {
    const cloth = '#3e3c3b'
    const { back } = designedCover(
      a5('band', {
        back: { text: 'Trip' },
        style: { ...defaultCover('').style, backFill: cloth },
      }),
      0,
    )
    const size = (4.2 / 133) * 148
    expect(back.text?.font).toEqual({
      family: 'Lora Variable',
      weight: 400,
      sizeMm: size,
    })
    expect(back.text?.oblique).toBe(true)
    expect(back.text?.color).toBe(stampOn(cloth))
    const [line] = back.text?.lines ?? []
    // 'Trip': 2 sizes wide, centred on the back's middle
    expect(line?.text).toBe('Trip')
    expect((line?.x ?? NaN) + size).toBeCloseTo(15 + 74, 9)
    // line box 1.45 × size from 42 % down: the baseline after the half-leading and the ascent
    const lineBox = 1.45 * size
    expect(line?.baseline).toBeCloseTo(
      15 + 0.42 * 210 + (lineBox - size) / 2 + 0.8 * size,
      9,
    )
  })

  it('breaks a long back text inside the 68 % and steps each line down a line box; a blank one sets nothing', () => {
    // 0.68 × 148 = 100.64 mm: 43 glyphs of 2.34 mm a line at most
    const text = 'Printed in Riga for the family and the friends'
    const { back } = designedCover(a5('band', { back: { text } }), 0)
    const size = (4.2 / 133) * 148
    const lines = back.text?.lines ?? []
    expect(lines.map((l) => l.text)).toEqual([
      'Printed in Riga for the family and the',
      'friends',
    ])
    expect(
      (lines[1]?.baseline ?? NaN) - (lines[0]?.baseline ?? NaN),
    ).toBeCloseTo(1.45 * size, 9)
    expect(
      designedCover(a5('band', { back: { text: '   ' } }), 0).back.text,
    ).toBeUndefined()
  })

  it('puts a cloth plate and its title where coverFront puts them for the photo’s ratio and the title’s lines', () => {
    const title = 'Summer by the sea in the north of the bay'
    const { photo, title: set } = designedCover(
      a5('cloth-photo', { front: { text: title } }, 0.8),
      3,
    )
    const lines = set?.lines.length ?? 0
    expect(lines).toBeGreaterThan(1)
    const front = coverFront('cloth-photo', {
      title,
      aspect: 148 / 210,
      photoRatio: 0.8,
      wrappedLines: lines,
    })
    const plate = front.photo ?? { x: NaN, y: NaN, w: NaN, h: NaN }
    expect(photo?.clip).toEqual(photo?.box)
    expect(photo?.box.x).toBeCloseTo(175 + plate.x * 148, 9)
    expect(photo?.box.y).toBeCloseTo(15 + plate.y * 210, 9)
    expect(photo?.box.width).toBeCloseTo(plate.w * 148, 9)
    expect(set?.box.y).toBeCloseTo(15 + front.title.box.y * 210, 9)
    // No photo: no plate printed, the title under the kit's bare plate.
    const bare = designedCover(
      a5('cloth-photo', { front: { text: 'Lake' } }),
      3,
    )
    expect(bare.photo).toBeUndefined()
    const bareFront = coverFront('cloth-photo', {
      title: 'Lake',
      aspect: 148 / 210,
    })
    expect(bare.title?.box.y).toBeCloseTo(15 + bareFront.title.box.y * 210, 9)
    // `type` has no photo's place, even with a photo.
    expect(designedCover(a5('type', {}, 1), 3).photo).toBeUndefined()
  })

  it('sets the title in the book face at the design size, inked by titleInk', () => {
    const text = 'Summer by the sea'
    const { title } = designedCover(a5('photo', { front: { text } }), 0)
    const set = coverFront('photo', { title: text, aspect: 148 / 210 }).title
    const font: TextFont = {
      family: 'Lora Variable',
      weight: 600,
      sizeMm: set.size * 148,
    }
    expect(title?.font).toEqual(font)
    expect(title?.oblique).toBe(true)
    expect(title?.tracking).toBeCloseTo(0.16 * font.sizeMm, 9)
    expect(title?.lines.map((line) => line.text)).toEqual(['SUMMER BY THE SEA'])
    // No photo painted: ink, as the kit's bare front; white over a photo.
    expect(title?.color).toBe(INK)
    expect(
      designedCover(a5('photo', { front: { text } }, 1), 0).title?.color,
    ).toBe('#ffffff')
    const line = 1.25 * font.sizeMm
    expect(title?.lines[0]?.baseline).toBeCloseTo(
      (title?.box.y ?? 0) + (line - font.sizeMm) / 2 + 0.8 * font.sizeMm,
      9,
    )
    expect(title?.lines[0]?.x).toBe(title?.box.x)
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
    const text = 'A long summer by the sea'
    const { title } = designedCover(a5('type', { front: { text } }), 0)
    const set = coverFront('type', { title: text, aspect: 148 / 210 }).title
    expect(title?.lines.map((line) => line.text)).toEqual(set.lines)
    expect(
      designedCover(a5('type', { front: { text: '  ' } }), 0).title,
    ).toBeUndefined()
  })

  it('sets a long spine by fitSpine in the kit’s px: capitals at 600, 0.12 em apart, stamped on the cloth', () => {
    const long = 'A very long spine title '.repeat(12).trim()
    const input = a5('band', {
      spine: { text: long },
      style: { ...defaultCover('').style, backFill: '#eee6df' },
    })
    const { spine } = designedCover(input, 0)
    const px = COVER_KIT_PX / 308
    // the screen's run: half an em a glyph plus 0.12 em after each
    const run = (text: string, size: number) =>
      0.62 * size * Array.from(text).length
    const fit = fitSpine(
      long.toUpperCase(),
      { spine: 12 * px, face: 148 * px, height: 210 * px },
      run,
    )
    expect(spine?.text).toBe(fit.text)
    expect(spine?.text.startsWith('A VERY LONG SPINE')).toBe(true)
    expect(spine?.font.sizeMm).toBeCloseTo(fit.size / px, 9)
    expect(spine?.font.weight).toBe(600)
    expect(spine?.tracking).toBeCloseTo(0.12 * (spine?.font.sizeMm ?? NaN), 9)
    expect(spine?.color).toBe(stampOn('#eee6df'))
    // The run held inside 90 % of the spine's length.
    expect(
      run(spine?.text ?? '', spine?.font.sizeMm ?? NaN),
    ).toBeLessThanOrEqual(0.9 * 210 + 1e-9)
    expect(
      designedCover(a5('band', { spine: { text: '' } }), 0).spine,
    ).toBeUndefined()
  })

  it('starts the spine 5 % under its top edge, centred across it, its line box 1 size high', () => {
    const { spine } = designedCover(a5('band', { spine: { text: 'Trip' } }), 0)
    const size = spine?.font.sizeMm ?? NaN
    expect(spine?.text).toBe('TRIP')
    // spine (163, 15) 12 × 210
    expect(spine?.x).toBeCloseTo(163 + 6, 9)
    expect(spine?.y).toBeCloseTo(15 + 0.05 * 210, 9)
    // the baseline 0.8 size under the line box's over edge, half a size before the middle
    expect(spine?.baseline).toBeCloseTo(0.8 * size - size / 2, 9)
  })

  it('sizes a short spine at 55 % of its width, capped by the front’s width rule', () => {
    const a5px = COVER_KIT_PX / 308
    const short = designedCover(a5('type', { spine: { text: 'Lake' } }), 0)
    expect((short.spine?.font.sizeMm ?? NaN) * a5px).toBeCloseTo(
      tenth(0.55 * 12 * a5px),
      9,
    )
    // A wide, low board: the cap is 3.5 % of the front's width.
    const wide = { widthMm: 300, heightMm: 120 }
    // 61 spreads: a 32 mm spine, wider than the cap.
    const input = a5('type', { spine: { text: 'Lake' } }, undefined, wide, 61)
    const px = COVER_KIT_PX / input.geometry.coverW
    expect(0.55 * input.geometry.spine * px).toBeGreaterThan(0.035 * 300 * px)
    expect(
      (designedCover(input, 0).spine?.font.sizeMm ?? NaN) * px,
    ).toBeCloseTo(tenth(0.035 * 300 * px), 9)
  })
})

describe('designedTitleNeed', () => {
  it('embeds the title as set: upper case for photo, as typed for the others', () => {
    const lake = { ...defaultCover('Lake'), front: { text: 'Lake' } }
    expect(designedTitleNeed('photo', lake)).toEqual({
      weight: 600,
      text: 'LAKE',
    })
    expect(designedTitleNeed('type', lake)).toEqual({
      weight: 800,
      text: 'Lake',
    })
  })
})

describe('designedTextNeeds', () => {
  it('embeds the spine’s capitals with the cut’s ellipsis at 600, the back’s text in its family', () => {
    const lake = {
      ...defaultCover('Lake'),
      spine: { text: 'Lake' },
      back: { text: 'Printed' },
    }
    expect(designedTextNeeds(lake, FACE, 'Inter Variable')).toEqual([
      { font: { family: 'Lora Variable', weight: 600 }, text: 'LAKE…' },
      { font: { family: 'Inter Variable', weight: 400 }, text: 'Printed' },
    ])
    // no spine text: nothing set on it, not even the ellipsis
    const [spine] = designedTextNeeds(
      { ...lake, spine: { text: '' } },
      FACE,
      'Lora Variable',
    )
    expect(spine?.text).toBe('')
  })
})
