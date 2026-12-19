import { describe, expect, it } from 'vitest'
import type { ResolvedItem } from '../../../../core'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import { partChar } from '../../../kitDesign'
import {
  bookText,
  caretOf,
  fieldText,
  frameOnSpread,
  overMark,
  PART_TAGS,
  partValues,
  takesCaret,
  textFrameOf,
  textsOnSpread,
} from './textModel'

const D = partChar('Date')
const C = partChar('Caption')
const S = partChar('Spread')

const text = (id: string, extra: Record<string, unknown> = {}) =>
  makeFrame({
    id,
    kind: 'text',
    rect: { x: 10, y: 20, width: 60, height: 14 },
    content: { type: 'static', text: 'Hi' },
    ...extra,
  })

const book = makeBook({
  spreads: [
    makeSpread({
      id: 's1',
      frames: [
        text('t'),
        text('live', {
          content: { type: 'template', template: '{caption}. {date} {x}' },
          styleId: 'title',
        }),
        text('locked', { locked: true }),
        makeFrame({ id: 'p', rect: { x: 0, y: 0, width: 10, height: 10 } }),
      ],
    }),
  ],
})
function need<T>(v: T | undefined): T {
  if (v === undefined) throw new Error('missing')
  return v
}

const spread = need(book.spreads[0])

describe('textModel', () => {
  it('a template’s tags become part characters in the field and back; a static text stays as it is', () => {
    expect(fieldText(undefined)).toBe('')
    expect(fieldText({ type: 'static', text: '{date} x' })).toBe('{date} x')
    expect(
      fieldText({
        type: 'template',
        template: '{date}{bookTitle}{caption}{camera}{spread} {other}',
      }),
    ).toBe(`${D}${partChar('Title')}${C}${partChar('Camera')}${S} {other}`)
    expect(bookText(`${C}. ${D} at ${S}`)).toBe('{caption}. {date} at {spread}')
    expect(bookText('plain')).toBe('plain')
    // M347: `Title` is the book's title; the old editor's `{title}` stays words and goes back as it was
    expect(bookText(partChar('Title'))).toBe('{bookTitle}')
    const old = fieldText({ type: 'template', template: '{title} x' })
    expect(old).toBe('{title} x')
    expect(bookText(old)).toBe('{title} x')
    expect(Object.values(PART_TAGS)).toEqual([
      '{date}',
      '{bookTitle}',
      '{caption}',
      '{camera}',
      '{spread}',
    ])
  })

  it('a live frame’s parts say what the engine resolves for each tag alone; a static frame has none', () => {
    const live = need(spread.frames.find((f) => f.id === 'live'))
    const plain = need(spread.frames.find((f) => f.id === 't'))
    const values = partValues(book, spread, live)
    expect(Object.keys(values)).toEqual([
      'Date',
      'Title',
      'Caption',
      'Camera',
      'Spread',
    ])
    expect(values.Title).toBe(book.title ?? '')
    expect(partValues(book, spread, plain)).toEqual({})
  })

  it('finds the text frame typed in; another kind, another spread or none is null', () => {
    expect(textFrameOf(book, 's1', 't')?.frame.id).toBe('t')
    expect(textFrameOf(book, 's1', 't')?.spread.id).toBe('s1')
    expect(textFrameOf(book, 's1', 'p')).toBeNull()
    expect(textFrameOf(book, 's1', 'nope')).toBeNull()
    expect(textFrameOf(book, 's9', 't')).toBeNull()
  })

  it('a text frame takes the caret unless locked; a photo frame never', () => {
    const frames = spread.frames
    const by = (id: string) => frames.find((f) => f.id === id)
    expect(takesCaret(by('t'))).toBe(true)
    expect(takesCaret(by('locked'))).toBe(false)
    expect(takesCaret(by('p'))).toBe(false)
    expect(takesCaret(undefined)).toBe(false)
  })

  it('the caret is the selection’s moving end, the pick began at the other', () => {
    expect(
      caretOf({
        selectionStart: 2,
        selectionEnd: 5,
        selectionDirection: 'forward',
      }),
    ).toEqual({ at: 5, from: 2 })
    expect(
      caretOf({
        selectionStart: 2,
        selectionEnd: 5,
        selectionDirection: 'backward',
      }),
    ).toEqual({ at: 2, from: 5 })
    expect(
      caretOf({ selectionStart: 3, selectionEnd: 3, selectionDirection: null }),
    ).toEqual({ at: 3, from: 3 })
  })

  it('lists the spread’s own text frames by the engine’s boxes and turns, the book’s words', () => {
    const item = (frameId: string, extra: Partial<ResolvedItem> = {}) =>
      ({
        frameId,
        rectMm: { x: 56, y: 21, width: 112, height: 42 },
        rotation: 0,
        ...extra,
      }) as ResolvedItem
    const items = [
      item('t', { rotation: 8 }),
      item('live'),
      item('p'),
      item('gone'),
      item('t', { parent: true }),
    ]
    const out = textsOnSpread(book, 's1', {
      items,
      spreadWidthMm: 560,
      spreadHeightMm: 210,
    })
    expect(out.map((t) => t.id)).toEqual(['t', 'live'])
    expect(out[0]).toEqual({
      id: 't',
      box: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 },
      angle: 8,
      text: 'Hi',
      values: {},
      textStyle: 'caption',
    })
    expect(out[1]?.text).toBe(`${C}. ${D} {x}`)
    expect(out[1]?.textStyle).toBe('title')
    expect(
      textsOnSpread(book, 's9', {
        items,
        spreadWidthMm: 560,
        spreadHeightMm: 210,
      }),
    ).toEqual([])
  })

  it('a spread’s copy of a master text is typed in like its own text; a master’s item it only inherits is not (M337)', () => {
    const copied = makeBook({
      spreads: [
        makeSpread({
          id: 's2',
          frames: [text('own')],
          parentOverrides: {
            frames: [
              { ...text('copy'), overridesId: 'm-title' },
              {
                ...makeFrame({
                  id: 'copy-photo',
                  rect: { x: 0, y: 0, width: 10, height: 10 },
                }),
                overridesId: 'm-photo',
              },
            ],
          },
        }),
      ],
    })
    const s2 = need(copied.spreads[0])
    expect(frameOnSpread(s2, 'own')?.id).toBe('own')
    expect(frameOnSpread(s2, 'copy')?.id).toBe('copy')
    expect(frameOnSpread(s2, 'm-title')).toBeUndefined()
    expect(frameOnSpread(spread, 'copy')).toBeUndefined()
    expect(textFrameOf(copied, 's2', 'copy')?.frame.id).toBe('copy')
    expect(textFrameOf(copied, 's2', 'copy-photo')).toBeNull()

    const item = (frameId: string, extra: Partial<ResolvedItem> = {}) =>
      ({
        frameId,
        rectMm: { x: 56, y: 21, width: 112, height: 42 },
        rotation: 0,
        ...extra,
      }) as ResolvedItem
    const out = textsOnSpread(copied, 's2', {
      items: [
        item('m-title', { parent: true }),
        item('copy', { parent: true, override: true }),
        item('copy-photo', { parent: true, override: true }),
        item('own'),
      ],
      spreadWidthMm: 560,
      spreadHeightMm: 210,
    })
    expect(out.map((t) => t.id)).toEqual(['copy', 'own'])
    expect(out[0]?.text).toBe('Hi')
  })

  it('the + stands clear of the corner handle when the frame shows the line set, else in its corner', () => {
    const box = { x: 0, y: 0, w: 0.2, h: 0.2 }
    expect(overMark(box, { width: 1000, height: 400 })).toBe('handle')
    expect(overMark(box, { width: 100, height: 40 })).not.toBe('handle')
  })
})
